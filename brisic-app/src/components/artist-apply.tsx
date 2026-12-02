"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { startDemoUpload, submitArtistApplication, type ApplicationInput } from "@/app/artist-actions";
import { useToast } from "@/components/app-state";
import { Icon } from "@/components/icons";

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

/** PUTs a file to a signed URL with upload progress. */
function putFile(url: string, file: File, headers: Record<string, string>, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection."));
    xhr.send(file);
  });
}

type Form = Omit<ApplicationInput, "demoKey" | "demoType">;

/**
 * Become a Brisic creator: artists and podcasters apply here. Payout (bank) details are added
 * later in Creator Studio → Payouts, once approved, so applying stays quick.
 */
export function ArtistApplyForm({ genres, categories, email, initial, demoAllowed }: { genres: string[]; categories: string[]; email: string; initial?: Partial<Form>; demoAllowed: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState<Form>({
    role: "artist", stageName: "", legalName: "", phone: "", country: "Nigeria", city: "", genre: genres[0], bio: "",
    musicLinks: "", socialLinks: "", experience: "", rights: false, terms: false, ...initial,
  });
  const [demo, setDemo] = useState<File | null>(null);
  const [pct, setPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setV((x) => ({ ...x, [k]: e.target.value }));
  const artist = v.role === "artist";
  const pickRole = (role: Form["role"]) => setV((x) => ({ ...x, role, genre: role === "artist" ? (genres.includes(x.genre) ? x.genre : genres[0]) : (categories.includes(x.genre) ? x.genre : categories[0]) }));

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          let demoKey: string | null = null;
          if (demo) {
            const ticket = await startDemoUpload({ contentType: demo.type, size: demo.size });
            if (!ticket.ok) { toast(ticket.error); return; }
            setPct(0);
            await putFile(ticket.url, demo, ticket.headers, setPct);
            demoKey = ticket.key;
          }
          const r = await submitArtistApplication({ ...v, demoKey, demoType: demo?.type ?? null });
          if (!r.ok) { toast(r.error); return; }
          toast("Application sent!");
          router.refresh();
          window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (err) {
          toast(err instanceof Error ? err.message : "Could not send your application. Check your connection.");
        } finally {
          setBusy(false);
          setPct(null);
        }
      }}
    >
      <section className="panel p-4 sm:p-5">
        <h2 className="m-0 mb-3 text-[17px] font-semibold text-white">I am applying as</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["artist", "podcaster"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={v.role === r} onClick={() => pickRole(r)}
              className={`flex h-14 items-center justify-center gap-2 rounded-2xl border-[1.5px] text-[15.5px] font-semibold ${v.role === r ? "border-primary bg-primary/10 text-primary" : "border-line bg-transparent text-ink"}`}>
              <Icon name={r === "artist" ? "mic" : "radio"} size={18} /> {r === "artist" ? "An artist" : "A podcaster"}
            </button>
          ))}
        </div>
      </section>

      <Step n={1} title="About you">
        <Field title={artist ? "Artist name (what fans see)" : "Podcast or host name (what listeners see)"}>
          <input className="field" required maxLength={60} value={v.stageName} onChange={set("stageName")} placeholder={artist ? "e.g. Ama Joy" : "e.g. The Lagos Pod"} />
        </Field>
        <Field title="Full legal name" hint="As on your ID. Never shown to fans."><input className="field" required maxLength={80} value={v.legalName} onChange={set("legalName")} autoComplete="name" /></Field>
        <Field title="Email"><input className="field opacity-70" value={email} readOnly /></Field>
        <Field title="Phone (WhatsApp if you have it)"><input className="field" required inputMode="tel" maxLength={24} value={v.phone} onChange={set("phone")} placeholder="+234 801 234 5678" autoComplete="tel" /></Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field title="Country"><input className="field" required maxLength={40} value={v.country} onChange={set("country")} autoComplete="country-name" /></Field>
          <Field title="City / State"><input className="field" maxLength={60} value={v.city} onChange={set("city")} /></Field>
        </div>
      </Step>

      <Step n={2} title={artist ? "Your music" : "Your podcast"}>
        <Field title={artist ? "Main genre" : "Category"}>
          <select className="field" value={v.genre} onChange={set("genre")}>
            {(artist ? genres : categories).map((g) => <option key={g} value={g} className="bg-[#0b0f0d]">{g}</option>)}
          </select>
        </Field>
        <Field title="Short bio" hint={`Shown on your ${artist ? "artist page" : "show page"}. 30 to 800 characters.`}>
          <textarea className="field !h-28 !rounded-2xl !py-3" required maxLength={800} value={v.bio} onChange={set("bio")} placeholder={artist ? "Who you are, your sound, what you sing about." : "What your show is about and who it's for."} />
        </Field>
        <Field title={`Links to your ${artist ? "music" : "episodes"} (optional)`} hint={`New to releasing? Leave this empty${demoAllowed ? " or upload a demo below" : ""}. One link per line.`}>
          <textarea className="field !h-24 !rounded-2xl !py-3" maxLength={2000} value={v.musicLinks} onChange={set("musicLinks")} placeholder="https://…" />
        </Field>
        {demoAllowed && (
          <Field title={`${artist ? "Demo song" : "Sample episode"} (optional)`} hint="MP3, M4A or WAV, up to 80 MB. Only the Brisic team hears it.">
            <span className="flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-line px-4 py-3 hover:border-primary/60">
              <Icon name="plus" size={18} className="shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{demo ? demo.name : "Choose an audio file"}</span>
              <input type="file" accept="audio/*" className="sr-only" onChange={(e) => setDemo(e.target.files?.[0] ?? null)} />
            </span>
            {pct !== null && <span className="mt-2 block h-2 overflow-hidden rounded-full bg-white/10"><span className="block h-full bg-primary" style={{ width: `${pct}%` }} /></span>}
          </Field>
        )}
        <Field title="Social media (optional)" hint="Instagram, TikTok, X… One per line."><textarea className="field !h-20 !rounded-2xl !py-3" maxLength={2000} value={v.socialLinks} onChange={set("socialLinks")} placeholder="https://instagram.com/…" /></Field>
        <Field title={artist ? "Releases, shows or anything else (optional)" : "Episodes so far, guests or anything else (optional)"}><textarea className="field !h-20 !rounded-2xl !py-3" maxLength={800} value={v.experience} onChange={set("experience")} /></Field>
      </Step>

      <section className="panel flex flex-col gap-3 p-4 sm:p-5">
        <label className="flex items-start gap-2.5 text-[14px] text-ink">
          <input type="checkbox" checked={v.rights} onChange={(e) => setV((x) => ({ ...x, rights: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
          I own, or have the rights to, everything I will upload to Brisic.
        </label>
        <label className="flex items-start gap-2.5 text-[14px] text-ink">
          <input type="checkbox" checked={v.terms} onChange={(e) => setV((x) => ({ ...x, terms: e.target.checked }))} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--primary)]" />
          <span>I agree to Brisic&apos;s <a href="/terms" target="_blank" className="text-primary">Terms</a>.</span>
        </label>
        <p className="m-0 text-[12.5px] font-light text-muted">Once you&apos;re approved, you&apos;ll add your bank details in your studio under Payouts, before you start earning.</p>
        <button className="btn btn-primary mt-1 w-full !h-[50px] text-[16px]" disabled={busy}>{busy ? (pct !== null ? `Uploading demo… ${pct}%` : "Sending…") : "Send application"}</button>
      </section>
    </form>
  );
}
