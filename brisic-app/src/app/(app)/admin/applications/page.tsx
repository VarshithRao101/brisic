import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ago } from "@/lib/format";

const TABS = ["pending", "approved", "rejected"] as const;

export default async function AdminApplicationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (TABS as readonly string[]).includes(sp.status ?? "") ? sp.status! : "pending";
  const [rows, counts] = await Promise.all([
    prisma.artistApplication.findMany({
      where: { status }, orderBy: { createdAt: status === "pending" ? "asc" : "desc" }, take: 100,
      select: { id: true, role: true, stageName: true, genre: true, country: true, city: true, createdAt: true, reviewedAt: true, accountVerified: true, user: { select: { email: true } } },
    }),
    prisma.artistApplication.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const count = new Map(counts.map((c) => [c.status, c._count._all]));

  return (
    <>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <Link key={t} href={t === "pending" ? "/admin/applications" : `/admin/applications?status=${t}`} aria-current={status === t ? "true" : undefined} className={`chip shrink-0 capitalize ${status === t ? "chip-on" : ""}`}>
            {t} ({count.get(t) ?? 0})
          </Link>
        ))}
      </div>
      {!rows.length && <p className="panel m-0 p-4 text-[14px] font-light text-muted">{status === "pending" ? "No applications waiting. Listeners apply from Profile → Become a Brisic artist." : `No ${status} applications.`}</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((a) => (
          <li key={a.id}>
            <Link href={`/admin/applications/${a.id}`} className="panel flex items-center gap-3 px-4 py-3 hover:border-primary/50">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15.5px] font-medium text-white">{a.stageName} <span className="text-[12.5px] font-normal capitalize text-primary">· {a.role} · {a.genre}</span></span>
                <span className="block truncate text-[12.5px] font-light text-muted">{a.user.email} · {[a.city, a.country].filter(Boolean).join(", ")} · {status === "pending" ? `sent ${ago(a.createdAt)}` : `reviewed ${a.reviewedAt ? ago(a.reviewedAt) : ""}`}{a.accountVerified ? " · bank confirmed" : ""}</span>
              </span>
              <span className="text-[13px] text-primary">Open →</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
