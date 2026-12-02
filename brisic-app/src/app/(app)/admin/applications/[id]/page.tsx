import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ago } from "@/lib/format";
import { ApplicationReview } from "@/components/admin-clients";

const links = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
const safeHref = (u: string) => (/^https?:\/\//i.test(u) ? u : undefined);

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (<><dt className="text-muted">{k}</dt><dd className="m-0 break-words text-ink">{children}</dd></>);
}

export default async function AdminApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.artistApplication.findUnique({
    where: { id },
    include: { user: { select: { id: true, email: true, name: true, createdAt: true, _count: { select: { applications: true } } } } },
  });
  if (!a) notFound();

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/applications" className="text-[14px] text-primary">← All applications</Link>
      <section className="panel p-4 sm:p-5">
        <p className={`m-0 text-[12px] font-semibold uppercase tracking-[0.14em] ${a.status === "pending" ? "text-[#ffcf87]" : a.status === "approved" ? "text-primary" : "text-[#ff9b9b]"}`}>{a.status}</p>
        <h2 className="m-0 mt-1 text-[24px] font-bold text-white">{a.stageName} <span className="align-middle text-[13px] font-semibold capitalize text-primary">· {a.role}</span></h2>
        <p className="m-0 text-[14px] text-muted">{a.genre} · {[a.city, a.country].filter(Boolean).join(", ")} · sent {ago(a.createdAt)}</p>
        <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
          <Row k="Legal name">{a.legalName}</Row>
          <Row k="Account">{a.user.email} · joined {ago(a.user.createdAt)}{a.user._count.applications > 1 ? ` · ${a.user._count.applications} applications` : ""}</Row>
          <Row k="Phone">{a.phone}</Row>
        </dl>
      </section>

      <section className="panel p-4 sm:p-5">
        <h3 className="m-0 mb-2 text-[16px] font-semibold text-white">Bio</h3>
        <p className="m-0 whitespace-pre-line text-[14.5px] font-light text-ink/90">{a.bio}</p>
        <h3 className="m-0 mb-1.5 mt-4 text-[16px] font-semibold text-white">{a.role === "podcaster" ? "Episodes" : "Music"}</h3>
        {a.demoKey && <audio controls preload="none" src={`/api/media/demo/${a.id}`} className="mb-2 w-full" />}
        {links(a.musicLinks).length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
            {links(a.musicLinks).map((l) => <li key={l} className="truncate">{safeHref(l) ? <a href={l} target="_blank" rel="noopener noreferrer nofollow" className="text-primary">{l}</a> : l}</li>)}
          </ul>
        ) : !a.demoKey && <p className="m-0 text-[14px] font-light text-muted">No links or demo yet (new {a.role}).</p>}
        {a.socialLinks && (
          <>
            <h3 className="m-0 mb-1.5 mt-4 text-[16px] font-semibold text-white">Social</h3>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
              {links(a.socialLinks).map((l) => <li key={l} className="truncate">{safeHref(l) ? <a href={l} target="_blank" rel="noopener noreferrer nofollow" className="text-primary">{l}</a> : l}</li>)}
            </ul>
          </>
        )}
        {a.experience && (<><h3 className="m-0 mb-1.5 mt-4 text-[16px] font-semibold text-white">Experience</h3><p className="m-0 whitespace-pre-line text-[14.5px] font-light text-ink/90">{a.experience}</p></>)}
      </section>

      {a.accountNumber && (
      <section className="panel p-4 sm:p-5">
        <h3 className="m-0 mb-2 text-[16px] font-semibold text-white">Payout account</h3>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
          <Row k="Bank">{a.bankName}</Row>
          <Row k="Number">{a.accountNumber}</Row>
          <Row k="Name">{a.accountName} {a.accountVerified ? <span className="text-primary">· confirmed by the bank</span> : <span className="text-[#ffcf87]">· not confirmed</span>}</Row>
        </dl>
        {!a.accountVerified && <p className="m-0 mt-2 text-[12.5px] font-light text-muted">Check the account name matches the legal name before approving.</p>}
      </section>
      )}

      {a.status === "pending" ? <ApplicationReview id={a.id} name={a.stageName} role={a.role} /> : (
        <p className="panel m-0 p-4 text-[14px] text-ink/90">Reviewed by {a.reviewedBy ?? "an admin"}{a.reviewedAt ? ` ${ago(a.reviewedAt)}` : ""}.{a.adminNote ? ` Note: “${a.adminNote}”` : ""}</p>
      )}
    </div>
  );
}
