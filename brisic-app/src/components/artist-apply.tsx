"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { checkBankAccount, submitArtistApplication, type ApplicationInput } from "@/app/artist-actions";
import { useToast } from "@/components/app-state";
import { Icon } from "@/components/icons";

type Bank = { name: string; code: string };

const label = "mb-1.5 block text-[13px] font-medium text-ink/85";
function Field({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <label className="mb-3.5 block">
      <span className={label}>{title}</span>
      {children}
      {hint && <span className="mt-1 block text-[12px] font-light text-muted">{hint}</span>}
    </label>
  );
}
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="panel p-4 sm:p-5">
      <h2 className="m-0 mb-4 flex items-center gap-2.5 text-[17px] font-semibold text-white">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[14px] font-bold text-primary-ink">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The artist application: about you, your music, and where Brisic sends your earnings. */
export function ArtistApplyForm({ banks, genres, email, initial }: { banks: Bank[]; genres: string[]; email: string; initial?: Partial<ApplicationInput> }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState<ApplicationInput>({
    stageName: "", legalName: "", phone: "", country: "Nigeria", city: "", genre: genres[0], bio: "",
    musicLinks: "", socialLinks: "", experience: "", bankName: "", bankCode: "", accountNumber: "", accountName: "",
    rights: false, terms: false, ...initial,
  });
  const [checking, setChecking] = useState(false);
  const [verified, setVerified] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof ApplicationInput) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));

  const verify = async (accountNumber: string, bankCode: string) => {
    setVerified(null);
    if (!bankCode || !/^\d{10}$/.test(accountNumber)) return;
    setChecking(true);
    const r = await checkBankAccount(accountNumber, bankCode).catch(() => null);
    setChecking(false);
    if (r?.ok && r.name) { setVerified(r.name); setV((x) => ({ ...x, accountName: r.name! })); }
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const r = await submitArtistApplication(v).catch(() => null);
        setBusy(false);
        if (!r || !r.ok) return toast(r && !r.ok ? r.error : "Could not send your application. Check your connection.");
        toast("Application sent!");
        router.refresh();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      <Step n={1} title="About you">
        <Field title="Artist name (what fans see)"><input className="field" required maxLength={60} value={v.stageName} onChange={set("stageName")} placeholder="e.g. Ama Joy" /></Field>
        <Field title="Full legal name" hint="As on your ID and bank account. Never shown to fans."><input className="field" required maxLength={80} value={v.legalName} onChange={set("legalName")} autoComplete="name" /></Field>
        <Field title="Email"><input className="field opacity-70" value={email} readOnly /></Field>
        <Field title="Phone (WhatsApp if you have it)"><input className="field" required inputMode="tel" maxLength={24} value={v.phone} onChange={set("phone")} placeholder="+234 801 234 5678" autoComplete="tel" /></Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field title="Country"><input className="field" required maxLength={40} value={v.country} onChange={set("country")} autoComplete="country-name" /></Field>
          <Field title="City / State"><input className="field" maxLength={60} value={v.city} onChange={set("city")} /></Field>
        </div>
      </Step>

      <Step n={2} title="Your music">
        <Field title="Main genre">
          <select className="field" value={v.genre} onChange={set("genre")}>
            {genres.map((g) => <option key={g} value={g} className="bg-[#0b0f0d]">{g}</option>)}
          </select>
        </Field>
        <Field title="Short bio" hint="Shown on your artist page. 30 to 800 characters."><textarea className="field !h-28 !rounded-2xl !py-3" required maxLength={800} value={v.bio} onChange={set("bio")} placeholder="Who you are, your sound, what you sing about." /></Field>
        <Field title="Links to your music" hint="At least one: YouTube, Audiomack, Boomplay, Spotify, SoundCloud… One per line."><textarea className="field !h-24 !rounded-2xl !py-3" required maxLength={2000} value={v.musicLinks} onChange={set("musicLinks")} placeholder="https://…" /></Field>
        <Field title="Social media (optional)" hint="Instagram, TikTok, X… One per line."><textarea className="field !h-20 !rounded-2xl !py-3" maxLength={2000} value={v.socialLinks} onChange={set("socialLinks")} placeholder="https://instagram.com/…" /></Field>
        <Field title="Releases, shows or anything else (optional)"><textarea className="field !h-20 !rounded-2xl !py-3" maxLength={800} value={v.experience} onChange={set("experience")} /></Field>
      </Step>

      <Step n={3} title="Payout account">
        <p className="m-0 -mt-1 mb-4 text-[13px] font-light text-muted">Gifts and exclusive sales from fans are paid to this account. Use an account in your own name. Only the Brisic team can change it later.</p>
        <Field title="Bank">
          {banks.length ? (
            <select
              className="field" required value={v.bankCode}
              onChange={(e) => { const b = banks.find((x) => x.code === e.target.value); setV((x) => ({ ...x, bankCode: b?.code ?? "", bankName: b?.name ?? "" })); void verify(v.accountNumber, b?.code ?? ""); }}
            >
              <option value="" className="bg-[#0b0f0d]">Choose your bank</option>
              {banks.map((b) => <option key={b.code} value={b.code} className="bg-[#0b0f0d]">{b.name}</option>)}
            </select>
          ) : (
            <input className="field" required maxLength={80} value={v.bankName} onChange={set("bankName")} placeholder="e.g. GTBank" />
          )}
        </Field>
        <Field title="Account number (10 digits)">
          <input
            className="field" required inputMode="numeric" maxLength={10} value={v.accountNumber}
            onChange={(e) => { const n = e.target.value.replace(/\D/g, "").slice(0, 10); setV((x) => ({ ...x, accountNumber: n })); if (n.length === 10) void verify(n, v.bankCode); else setVerified(null); }}
          />
        </Field>
        <Field title="Account name" hint={verified ? undefined : banks.length ? "Filled in automatically once the bank confirms the account." : "Exactly as your bank shows it."}>
          <input className="field" required maxLength={80} value={v.accountName} onChange={set("accountName")} readOnly={!!verified} />
          {checking && <span className="mt-1 block text-[12.5px] text-muted">Checking with your bank…</span>}
          {verified && <span className="mt-1 flex items-center gap-1 text-[12.5px] text-primary"><Icon name="check" size={14} /> Confirmed by the bank</span>}
        </Field>
      </Step>

      <section className="panel flex flex-col gap-3 p-4 sm:p-5">
        <label className="flex items-start gap-2.5 text-[14px] text-ink">
          <input type="checkbox" checked={v.rights} onChange={(e) => setV((x) => ({ ...x, rights: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
          I own, or have the rights to, all music I will upload to Brisic.
        </label>
        <label className="flex items-start gap-2.5 text-[14px] text-ink">
          <input type="checkbox" checked={v.terms} onChange={(e) => setV((x) => ({ ...x, terms: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
          <span>I agree to Brisic&apos;s <a href="/terms" target="_blank" className="text-primary">Terms</a> and that my earnings are paid to the account above.</span>
        </label>
        <button className="btn btn-primary mt-1 w-full !h-[50px] text-[16px]" disabled={busy}>{busy ? "Sending…" : "Send application"}</button>
      </section>
    </form>
  );
}
