// Server-only payout helpers (not server actions: the browser can't call these).
import { prisma } from "@/lib/prisma";
import { naira } from "@/lib/earnings";

/** Puts a payout's amount back in the artist's balance and tells them. */
export async function returnPayout(id: string, status: "rejected" | "failed", note: string | null, by: string | null) {
  await prisma.$transaction(async (tx) => {
    const p = await tx.payoutRequest.findUnique({ where: { id } });
    if (!p || !["requested", "processing"].includes(p.status)) return;
    await tx.payoutRequest.update({ where: { id }, data: { status, adminNote: note, processedBy: by ?? p.processedBy } });
    await tx.artistLedger.create({ data: { artistId: p.artistId, kind: "PAYOUT_RETURNED", amountKobo: p.amountKobo, note: status === "failed" ? "Payout failed, amount returned to your balance" : "Payout not approved, amount returned to your balance", refId: p.id } });
    const owner = await tx.artistProfile.findUnique({ where: { id: p.artistId }, select: { userId: true } });
    if (owner) await tx.notification.create({ data: { userId: owner.userId, title: status === "failed" ? "Payout failed" : "Payout not approved", body: `${naira(p.amountKobo)} is back in your balance.${note ? ` ${note}` : ""}`, href: "/studio?tab=payouts" } });
  }, { maxWait: 10_000, timeout: 20_000 });
}

/** Called by the Paystack webhook for transfer.success / transfer.failed / transfer.reversed. */
export async function settleTransferEvent(event: string, reference: string) {
  const p = await prisma.payoutRequest.findUnique({ where: { reference }, select: { id: true, status: true, amountKobo: true, artistId: true } });
  if (!p || p.status !== "processing") return;
  if (event === "transfer.success") {
    await prisma.$transaction(async (tx) => {
      await tx.payoutRequest.update({ where: { id: p.id }, data: { status: "paid", paidAt: new Date() } });
      const owner = await tx.artistProfile.findUnique({ where: { id: p.artistId }, select: { userId: true } });
      if (owner) await tx.notification.create({ data: { userId: owner.userId, title: "Payout sent 💸", body: `${naira(p.amountKobo)} was sent to your bank account.`, href: "/studio?tab=payouts" } });
    });
  } else {
    await returnPayout(p.id, "failed", "The bank transfer didn't go through.", null);
  }
}
