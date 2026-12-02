import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getAccess } from "@/lib/creators";
import { MUSIC_GENRES, PODCAST_CATEGORIES } from "@/lib/catalog/genres";
import { storageMode } from "@/lib/storage";
import { ago } from "@/lib/format";
import { BackButton } from "@/components/controls";
import { ArtistApplyForm } from "@/components/artist-apply";

export const metadata = { title: "Become a Brisic creator" };

/** Listeners apply here to become a Brisic artist or podcaster. */
export default async function ApplyPage() {
  const [user, access] = await Promise.all([requireUser(), getAccess()]);
  const last = await prisma.artistApplication.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });

  const header = (
    <>
      <BackButton />
      <h1 className="m-0 text-[28px] font-bold text-white">Become a Brisic <span className="text-primary">creator</span></h1>
      <p className="m-0 mb-5 mt-1 text-[14.5px] font-light text-muted">Artists upload music, go live and sell exclusives. Podcasters publish shows and episodes. Fans support you directly.</p>
    </>
  );

  if (access.isAdmin) {
    return <div className="mx-auto max-w-xl">{header}<p className="panel m-0 p-4 text-[14.5px] text-ink">Admin accounts manage creators from <Link href="/admin/applications" className="text-primary">Admin → Applications</Link>.</p></div>;
  }
  if (access.role) {
    return (
      <div className="mx-auto max-w-xl">{header}
        <div className="panel-glow p-5 text-center">
          <p className="m-0 text-[17px] font-semibold text-white">You&apos;re already a Brisic {access.role}.</p>
          <Link href="/studio" className="btn btn-primary mt-3">Open your studio</Link>
        </div>
      </div>
    );
  }
  if (last?.status === "pending") {
    return (
      <div className="mx-auto max-w-xl">{header}
        <div className="panel-glow p-5">
          <p className="m-0 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#ffcf87]">In review</p>
          <p className="m-0 mt-1 text-[18px] font-semibold text-white">Thanks, {last.stageName}! We&apos;re reviewing your application.</p>
          <p className="m-0 mt-2 text-[14px] font-light text-ink/85">Sent {ago(last.createdAt)}. You&apos;ll get a notification here as soon as the Brisic team decides. Once approved, your studio opens from your profile, and you add your bank details there under Payouts.</p>
          <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13.5px]">
            <dt className="text-muted">Applying as</dt><dd className="m-0 capitalize text-ink">{last.role}</dd>
            <dt className="text-muted">{last.role === "podcaster" ? "Category" : "Genre"}</dt><dd className="m-0 text-ink">{last.genre}</dd>
            {last.demoKey && (<><dt className="text-muted">Demo</dt><dd className="m-0 text-ink">Uploaded</dd></>)}
          </dl>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl">
      {header}
      {last?.status === "rejected" && (
        <div className="panel mb-4 border border-[#ffcf87]/40 p-4">
          <p className="m-0 text-[15px] font-semibold text-white">Your last application wasn&apos;t approved</p>
          {last.adminNote && <p className="m-0 mt-1 text-[14px] text-ink/90">“{last.adminNote}”</p>}
          <p className="m-0 mt-1 text-[13px] font-light text-muted">Update the details below and send it again.</p>
        </div>
      )}
      <ArtistApplyForm
        genres={MUSIC_GENRES}
        categories={PODCAST_CATEGORIES}
        email={user.email ?? ""}
        demoAllowed={storageMode() !== "off"}
        initial={last ? {
          role: last.role === "podcaster" ? "podcaster" : "artist",
          stageName: last.stageName, legalName: last.legalName, phone: last.phone, country: last.country, city: last.city, genre: last.genre,
          bio: last.bio, musicLinks: last.musicLinks, socialLinks: last.socialLinks, experience: last.experience,
        } : undefined}
      />
    </div>
  );
}
