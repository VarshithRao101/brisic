import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export const CONTACT_EMAIL = "brisicmusic850@gmail.com";

/** Public page layout for the Privacy Policy and Terms (readable without signing in). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-2 text-[14px] text-muted hover:text-ink">
        <Image src="/assets/logo-b-glow.png" alt="" width={456} height={656} className="h-8 w-auto" /> Brisic
      </Link>
      <h1 className="m-0 mt-6 text-[32px] font-semibold leading-tight text-white">{title}</h1>
      <p className="m-0 mt-1 text-[13.5px] font-light text-muted">Last updated {updated}</p>
      <div className="legal mt-6 flex flex-col gap-5 text-[15px] font-light leading-relaxed text-ink/90 [&_h2]:m-0 [&_h2]:mb-1.5 [&_h2]:text-[18px] [&_h2]:font-semibold [&_h2]:text-white [&_li]:mb-1 [&_p]:m-0 [&_ul]:m-0 [&_ul]:pl-5">
        {children}
      </div>
      <p className="m-0 mt-10 text-[13px] font-light text-muted">
        <Link href="/privacy" className="text-primary">Privacy Policy</Link> · <Link href="/terms" className="text-primary">Terms of Service</Link> · Contact: <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary">{CONTACT_EMAIL}</a>
      </p>
    </main>
  );
}
