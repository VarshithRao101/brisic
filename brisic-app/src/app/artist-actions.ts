"use server";

// The artist journey, end to end:
//   listener applies (with payout account) → admin approves or rejects → artist sets up their page
//   → fans gift / unlock (earnings, see lib/earnings) → artist asks for a payout → admin pays it
//   (by hand, or with Paystack Transfers) → the artist is told.

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireUserId } from "@/lib/session";
import { isAdminEmail, slugify } from "@/lib/creators";
import { MUSIC_GENRES, PODCAST_CATEGORIES } from "@/lib/catalog/genres";
import { hit, waitText } from "@/lib/rate-limit";
import { exists, newKey, removeFile, storageMode, uploadUrl, UPLOAD_RULES } from "@/lib/storage";
import { createRecipient, listBanks, resolveAccount, startTransfer, transfersEnabled } from "@/lib/paystack";
import { artistMoney, naira, payoutMinNaira } from "@/lib/earnings";
import { returnPayout } from "@/lib/payouts";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const str = (v: unknown, max: number) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const refresh = () => revalidatePath("/", "layout");
// Money transactions get more time than Prisma's 5 s default (a sleeping database can be slow to wake).
const TX = { maxWait: 10_000, timeout: 20_000 };

async function me() {
  const userId = await requireUserId();
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, creatorRole: true, artistProfile: { select: { id: true, name: true, setupDone: true, payoutAccountNumber: true } } },
  });
  if (!u) throw new Error("Not signed in");
  return u;
}
async function adminOnly() {
  const u = await me();
  if (!isAdminEmail(u.email)) throw new Error("FORBIDDEN");
  return u;
}
const guard = async <T,>(fn: () => Promise<Result<T>>): Promise<Result<T>> => {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof Error && e.message === "FORBIDDEN") return { ok: false, error: "You don't have access to this." };
    throw e;
  }
};

/** In-app notification for every admin account. */
async function notifyAdmins(title: string, body: string, href: string) {
  const emails = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (!emails.length) return;
  const admins = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
  if (admins.length) await prisma.notification.createMany({ data: admins.map((a) => ({ userId: a.id, title, body, href })) });
}

async function freeArtistId(name: string) {
  const base = slugify(name);
  for (let n = 1; n < 50; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!(await prisma.artistProfile.findUnique({ where: { id }, select: { id: true } }))) return id;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// ---------- Bank details (for the application form and payouts) ----------

export async function bankList() {
  await requireUserId();
  return listBanks();
}

/** Confirms the account holder's name with Paystack (when connected). */
export async function checkBankAccount(accountNumber: string, bankCode: string): Promise<Result<{ name: string | null }>> {
  const userId = await requireUserId();
  const lim = await hit("bankcheck:" + userId, 15, 3600);
  if (!lim.ok) return { ok: false, error: `Too many checks. Try again in ${waitText(lim.retryAfterSec)}.` };
  const name = await resolveAccount(str(accountNumber, 10), str(bankCode, 20));
  return { ok: true, name };
}

// ---------- Listener: apply to be an artist ----------

export type ApplicationInput = {
  role: "artist" | "podcaster";
  stageName: string; legalName: string; phone: string; country: string; city: string; genre: string; bio: string;
  musicLinks: string; socialLinks: string; experience: string;
  demoKey?: string | null; demoType?: string | null;
  rights: boolean; terms: boolean;
};

const urlLines = (v: string, max: number) =>
  text(v, 2000).split(/\s*\n\s*|\s+(?=https?:\/\/)/).map((l) => l.trim()).filter(Boolean).slice(0, max).join("\n");

/** Signed link for an applicant's optional demo (audio, up to 80 MB). Any signed-in listener can use it. */
export async function startDemoUpload(input: { contentType: string; size: number }): Promise<Result<{ key: string; url: string; headers: Record<string, string> }>> {
  const u = await me();
  if (u.creatorRole) return { ok: false, error: "Your account is already a creator." };
  if (storageMode() === "off") return { ok: false, error: "Demo uploads aren't available right now. Add a link instead." };
  const rules = UPLOAD_RULES.audio;
  if (!(rules.types as readonly string[]).includes(input.contentType)) return { ok: false, error: "Use an MP3, M4A, AAC, WAV, OGG or FLAC file." };
  if (!(input.size > 0) || input.size > rules.maxBytes) return { ok: false, error: `That file is too big (max ${Math.round(rules.maxBytes / 1048576)} MB).` };
  const lim = await hit("demo:" + u.id, 6, 86400);
  if (!lim.ok) return { ok: false, error: `Too many uploads. Try again in ${waitText(lim.retryAfterSec)}.` };
  const key = newKey(`demos/${u.id}`, input.contentType);
  return { ok: true, key, ...(await uploadUrl(key, input.contentType)) };
}

export async function submitArtistApplication(input: ApplicationInput): Promise<Result> {
  const u = await me();
  if (u.creatorRole) return { ok: false, error: "Your account is already a Brisic creator." };
  if (isAdminEmail(u.email)) return { ok: false, error: "Admin accounts can't apply as creators." };
  const pending = await prisma.artistApplication.findFirst({ where: { userId: u.id, status: "pending" }, select: { id: true } });
  if (pending) return { ok: false, error: "You already have an application waiting for review." };
  const lim = await hit("apply:" + u.id, 3, 86400);
  if (!lim.ok) return { ok: false, error: `You can apply again in ${waitText(lim.retryAfterSec)}.` };

  const role = input.role === "podcaster" ? "podcaster" : "artist";
  const d = {
    role, stageName: str(input.stageName, 60), legalName: str(input.legalName, 80), phone: str(input.phone, 24),
    country: str(input.country, 40) || "Nigeria", city: str(input.city, 60), genre: str(input.genre, 40),
    bio: text(input.bio, 800), musicLinks: urlLines(input.musicLinks, 5), socialLinks: urlLines(input.socialLinks, 6),
    experience: text(input.experience, 800),
  };
  const artist = role === "artist";
  if (!d.stageName) return { ok: false, error: artist ? "Add your artist (stage) name." : "Add your podcast or host name." };
  if (d.legalName.split(" ").length < 2) return { ok: false, error: "Add your full legal name (first and last name)." };
  if (!/^\+?[\d\s-]{7,20}$/.test(d.phone)) return { ok: false, error: "Add a phone number we can reach you on." };
  if (!(artist ? MUSIC_GENRES : PODCAST_CATEGORIES).includes(d.genre)) return { ok: false, error: artist ? "Pick your main genre." : "Pick your podcast's category." };
  if (d.bio.length < 30) return { ok: false, error: `Tell us a little more about ${artist ? "you and your music" : "you and your podcast"} (at least 30 characters).` };
  if (!input.rights || !input.terms) return { ok: false, error: "Please tick both boxes to confirm." };

  // Optional demo: must be this applicant's own finished upload.
  let demo: { demoKey: string; demoType: string } | null = null;
  if (input.demoKey) {
    if (!input.demoKey.startsWith(`demos/${u.id}/`) || !(await exists(input.demoKey))) return { ok: false, error: "The demo upload did not finish. Try again." };
    if (!(UPLOAD_RULES.audio.types as readonly string[]).includes(String(input.demoType))) return { ok: false, error: "Unsupported demo file." };
    demo = { demoKey: input.demoKey, demoType: String(input.demoType) };
  }

  await prisma.artistApplication.create({ data: { userId: u.id, ...d, ...(demo ?? {}) } });
  await prisma.notification.create({ data: { userId: u.id, title: "Application received", body: `Thanks! The Brisic team will review your ${role} application and let you know here.`, href: "/apply" } });
  await notifyAdmins(`New ${role} application`, `${d.stageName} (${d.genre}) applied to be a Brisic ${role}.`, "/admin/applications");
  refresh();
  return { ok: true };
}

// ---------- Admin: review applications ----------

export async function reviewApplication(id: string, decision: "approve" | "reject", note: string): Promise<Result> {
  return guard(async () => {
    const admin = await adminOnly();
    const app = await prisma.artistApplication.findUnique({ where: { id: str(id, 40) } });
    if (!app || app.status !== "pending") return { ok: false, error: "This application was already reviewed." };
    const adminNote = text(note, 600) || null;

    if (decision === "reject") {
      await prisma.$transaction([
        prisma.artistApplication.update({ where: { id: app.id }, data: { status: "rejected", adminNote, reviewedBy: admin.email, reviewedAt: new Date() } }),
        prisma.notification.create({ data: { userId: app.userId, title: "Artist application update", body: adminNote ? `Not approved this time: ${adminNote}` : "Your application wasn't approved this time. You can update it and apply again.", href: "/apply" } }),
      ]);
      refresh();
      return { ok: true };
    }

    const user = await prisma.user.findUnique({ where: { id: app.userId }, select: { creatorRole: true, artistProfile: { select: { id: true } } } });
    if (!user) return { ok: false, error: "That account no longer exists." };

    if (app.role === "podcaster") {
      await prisma.$transaction([
        prisma.artistApplication.update({ where: { id: app.id }, data: { status: "approved", adminNote, reviewedBy: admin.email, reviewedAt: new Date() } }),
        prisma.user.update({ where: { id: app.userId }, data: { creatorRole: "podcaster" } }),
        prisma.notification.create({ data: { userId: app.userId, title: "You're a Brisic podcaster! 🎙️", body: "Your application was approved. Open your Podcast Studio to create your show.", href: "/studio" } }),
      ]);
      refresh();
      return { ok: true };
    }

    // Older applications carried a payout account; new ones add it in Studio → Payouts.
    const payout = app.accountNumber && app.bankName && app.accountName
      ? { payoutBankName: app.bankName, payoutBankCode: app.bankCode, payoutAccountNumber: app.accountNumber, payoutAccountName: app.accountName, payoutRecipientCode: null }
      : {};
    // Work out the page address before the transaction, so the transaction stays short.
    const newId = user.artistProfile ? null : await freeArtistId(app.stageName);
    await prisma.$transaction(async (tx) => {
      await tx.artistApplication.update({ where: { id: app.id }, data: { status: "approved", adminNote, reviewedBy: admin.email, reviewedAt: new Date() } });
      await tx.user.update({ where: { id: app.userId }, data: { creatorRole: "artist" } });
      if (user.artistProfile) {
        await tx.artistProfile.update({ where: { id: user.artistProfile.id }, data: payout });
      } else {
        await tx.artistProfile.create({
          data: { id: newId!, userId: app.userId, name: app.stageName, genre: app.genre, bio: app.bio, setupDone: false, ...payout },
        });
      }
      await tx.notification.create({ data: { userId: app.userId, title: "You're a Brisic artist! 🎉", body: "Your application was approved. Open your Creator Studio to set up your page, then add your payout account under Payouts.", href: "/studio" } });
    }, TX);
    refresh();
    return { ok: true };
  });
}

// ---------- Artist: first-time setup ----------

export async function finishArtistSetup(input: { name: string; genre: string; bio: string; imageKey?: string | null }): Promise<Result> {
  const u = await me();
  if (u.creatorRole !== "artist" || !u.artistProfile) return { ok: false, error: "Only approved artists can do this." };
  const name = str(input.name, 60);
  const bio = text(input.bio, 800);
  if (!name) return { ok: false, error: "Add your artist name." };
  if (!MUSIC_GENRES.includes(input.genre)) return { ok: false, error: "Pick your main genre." };
  if (bio.length < 30) return { ok: false, error: "Write a short bio for your page (at least 30 characters)." };
  const id = u.artistProfile.id;
  const data: { name: string; genre: string; bio: string; setupDone: boolean; imageKey?: string } = { name, genre: input.genre, bio, setupDone: true };
  if (input.imageKey) {
    if (!input.imageKey.startsWith(`artists/${id}/`) || !(await exists(input.imageKey))) return { ok: false, error: "The photo upload did not finish. Try again." };
    const old = await prisma.artistProfile.findUnique({ where: { id }, select: { imageKey: true } });
    data.imageKey = input.imageKey;
    if (old?.imageKey && old.imageKey !== input.imageKey) await removeFile(old.imageKey);
  }
  await prisma.artistProfile.update({ where: { id }, data });
  refresh();
  return { ok: true };
}

/** For artists added directly by an admin (no application): add a payout account once. */
export async function setFirstPayoutAccount(input: { bankName: string; bankCode: string; accountNumber: string; accountName: string }): Promise<Result> {
  const u = await me();
  if (u.creatorRole !== "artist" || !u.artistProfile) return { ok: false, error: "Only artists can do this." };
  if (u.artistProfile.payoutAccountNumber) return { ok: false, error: "Your payout account is already set. Ask the Brisic team to change it." };
  const accountNumber = str(input.accountNumber, 20).replace(/\D/g, "");
  if (!str(input.bankName, 80) || !/^\d{10}$/.test(accountNumber)) return { ok: false, error: "Choose your bank and enter your 10-digit account number." };
  const bankCode = str(input.bankCode, 20) || null;
  const verified = bankCode ? await resolveAccount(accountNumber, bankCode) : null;
  const accountName = verified || str(input.accountName, 80);
  if (!accountName) return { ok: false, error: "Add the name on the bank account." };
  await prisma.artistProfile.update({
    where: { id: u.artistProfile.id },
    data: { payoutBankName: str(input.bankName, 80), payoutBankCode: bankCode, payoutAccountNumber: accountNumber, payoutAccountName: accountName, payoutRecipientCode: null },
  });
  refresh();
  return { ok: true };
}

// ---------- Artist: payouts ----------

export async function requestPayout(amountNaira: number): Promise<Result> {
  const u = await me();
  const a = u.artistProfile;
  if (u.creatorRole !== "artist" || !a) return { ok: false, error: "Only artists can ask for payouts." };
  const profile = await prisma.artistProfile.findUnique({ where: { id: a.id }, select: { name: true, payoutBankName: true, payoutBankCode: true, payoutAccountNumber: true, payoutAccountName: true } });
  if (!profile?.payoutAccountNumber || !profile.payoutBankName || !profile.payoutAccountName) return { ok: false, error: "Add your payout account first." };
  const amountKobo = Math.round(Number(amountNaira) * 100);
  const min = payoutMinNaira();
  if (!(amountKobo >= min * 100)) return { ok: false, error: `The smallest payout is ₦${min.toLocaleString("en-US")}.` };
  const lim = await hit("payout:" + a.id, 5, 86400);
  if (!lim.ok) return { ok: false, error: `Too many payout requests. Try again in ${waitText(lim.retryAfterSec)}.` };

  const ok = await prisma.$transaction(async (tx) => {
    // Lock this artist's ledger so two requests can't spend the same balance.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"payout:" + a.id}))`;
    const bal = await tx.artistLedger.aggregate({ where: { artistId: a.id }, _sum: { amountKobo: true } });
    if ((bal._sum.amountKobo ?? 0) < amountKobo) return false;
    const req = await tx.payoutRequest.create({
      data: { artistId: a.id, amountKobo, bankName: profile.payoutBankName!, bankCode: profile.payoutBankCode, accountNumber: profile.payoutAccountNumber!, accountName: profile.payoutAccountName! },
    });
    await tx.artistLedger.create({ data: { artistId: a.id, kind: "PAYOUT", amountKobo: -amountKobo, note: `Payout requested to ${profile.payoutBankName} ••••${profile.payoutAccountNumber!.slice(-4)}`, refId: req.id } });
    return true;
  }, TX);
  if (!ok) return { ok: false, error: "That's more than your available balance." };
  await notifyAdmins("Payout requested", `${profile.name} asked for ${naira(amountKobo)}.`, "/admin/payouts");
  refresh();
  return { ok: true };
}

// ---------- Admin: pay or return payouts ----------

/** Marks a payout paid after the admin sent the money themselves (bank app, etc.). */
export async function markPayoutPaid(id: string, reference: string): Promise<Result> {
  return guard(async () => {
    const admin = await adminOnly();
    const ref = str(reference, 80);
    if (!ref) return { ok: false, error: "Add the bank transfer reference so the artist can match it." };
    const p = await prisma.payoutRequest.findUnique({ where: { id: str(id, 40) }, select: { id: true, status: true, amountKobo: true, artistId: true } });
    if (!p || p.status !== "requested") return { ok: false, error: "This payout isn't waiting for payment." };
    const clash = await prisma.payoutRequest.findUnique({ where: { reference: ref }, select: { id: true } });
    if (clash) return { ok: false, error: "That reference is already used on another payout." };
    await prisma.$transaction(async (tx) => {
      await tx.payoutRequest.update({ where: { id: p.id }, data: { status: "paid", method: "manual", reference: ref, processedBy: admin.email, paidAt: new Date() } });
      const owner = await tx.artistProfile.findUnique({ where: { id: p.artistId }, select: { userId: true } });
      if (owner) await tx.notification.create({ data: { userId: owner.userId, title: "Payout sent 💸", body: `${naira(p.amountKobo)} was sent to your bank account. Reference: ${ref}`, href: "/studio?tab=payouts" } });
    }, TX);
    refresh();
    return { ok: true };
  });
}

export async function rejectPayout(id: string, note: string): Promise<Result> {
  return guard(async () => {
    const admin = await adminOnly();
    await returnPayout(str(id, 40), "rejected", text(note, 300) || null, admin.email);
    refresh();
    return { ok: true };
  });
}

/** Sends the payout with Paystack Transfers (when PAYSTACK_TRANSFERS="on"). The webhook marks it paid. */
export async function sendPayoutWithPaystack(id: string): Promise<Result<{ message: string }>> {
  return guard<{ message: string }>(async () => {
    const admin = await adminOnly();
    if (!transfersEnabled()) return { ok: false, error: "Paystack Transfers are off. Pay by bank and use “Mark as paid”." };
    const p = await prisma.payoutRequest.findUnique({ where: { id: str(id, 40) }, include: { artist: { select: { name: true, payoutRecipientCode: true, payoutAccountNumber: true } } } });
    if (!p || p.status !== "requested") return { ok: false, error: "This payout isn't waiting for payment." };
    if (!p.bankCode) return { ok: false, error: "This account has no bank code. Pay by bank and use “Mark as paid”." };
    let recipient = p.artist.payoutRecipientCode && p.artist.payoutAccountNumber === p.accountNumber ? p.artist.payoutRecipientCode : null;
    if (!recipient) {
      recipient = await createRecipient({ name: p.accountName, accountNumber: p.accountNumber, bankCode: p.bankCode });
      await prisma.artistProfile.update({ where: { id: p.artistId }, data: { payoutRecipientCode: recipient } });
    }
    const reference = `brs_payout_${p.id}_${randomBytes(3).toString("hex")}`;
    // Claim the payout first so it can't be sent twice.
    const claimed = await prisma.payoutRequest.updateMany({ where: { id: p.id, status: "requested" }, data: { status: "processing", method: "paystack", reference, processedBy: admin.email } });
    if (!claimed.count) return { ok: false, error: "Someone else is already processing this payout." };
    try {
      const t = await startTransfer({ amountKobo: p.amountKobo, recipient, reference, reason: `Brisic payout to ${p.artist.name}` });
      await prisma.payoutRequest.update({ where: { id: p.id }, data: { transferCode: t.transfer_code } });
      refresh();
      return { ok: true, message: t.status === "otp" ? "Transfer created. Approve it with the OTP in your Paystack dashboard." : "Transfer sent. It's marked paid when Paystack confirms." };
    } catch (e) {
      await returnPayout(p.id, "failed", e instanceof Error ? e.message : "Paystack refused the transfer.", admin.email);
      refresh();
      return { ok: false, error: `Paystack refused the transfer: ${e instanceof Error ? e.message : "unknown error"}. The amount went back to the artist's balance.` };
    }
  });
}

/** Admin changes an artist's payout account (e.g. the artist asked to switch banks). */
export async function adminSetPayoutAccount(artistId: string, input: { bankName: string; bankCode: string; accountNumber: string; accountName: string }): Promise<Result> {
  return guard(async () => {
    await adminOnly();
    const accountNumber = str(input.accountNumber, 20).replace(/\D/g, "");
    if (!str(input.bankName, 80) || !/^\d{10}$/.test(accountNumber) || !str(input.accountName, 80)) return { ok: false, error: "Bank, 10-digit account number and account name are all needed." };
    const open = await prisma.payoutRequest.count({ where: { artistId: str(artistId, 80), status: { in: ["requested", "processing"] } } });
    if (open) return { ok: false, error: "Finish or reject this artist's open payouts first." };
    await prisma.artistProfile.update({
      where: { id: str(artistId, 80) },
      data: { payoutBankName: str(input.bankName, 80), payoutBankCode: str(input.bankCode, 20) || null, payoutAccountNumber: accountNumber, payoutAccountName: str(input.accountName, 80), payoutRecipientCode: null },
    });
    refresh();
    return { ok: true };
  });
}

/** Read-only money summary for the signed-in artist's Payouts tab. */
export async function myArtistMoney() {
  const u = await me();
  if (!u.artistProfile) return null;
  return artistMoney(u.artistProfile.id);
}
