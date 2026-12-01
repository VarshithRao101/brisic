import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { fmtCoins, timeAgo } from "@/lib/format";
import { naira } from "@/lib/earnings";

const STATUSES = ["all", "success", "pending", "failed"] as const;

/** Every Paystack checkout: B-Coin bundles and Premium. */
export default async function AdminPaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status! : "all";
  const [rows, totals] = await Promise.all([
    prisma.payment.findMany({
      where: status === "all" ? {} : { status }, orderBy: { createdAt: "desc" }, take: 150,
      include: { user: { select: { id: true, email: true } } },
    }),
    prisma.payment.groupBy({ by: ["kind"], where: { status: "success" }, _sum: { amountKobo: true }, _count: { _all: true } }),
  ]);
  const t = new Map(totals.map((x) => [x.kind, x]));

  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2.5">
        <div className="panel px-4 py-3"><p className="m-0 text-[12.5px] font-light text-muted">B-Coin sales</p><p className="m-0 text-[20px] font-bold text-white">{naira(t.get("COINS")?._sum.amountKobo ?? 0)}</p><p className="m-0 text-[12px] text-ink/70">{t.get("COINS")?._count._all ?? 0} payments</p></div>
        <div className="panel px-4 py-3"><p className="m-0 text-[12.5px] font-light text-muted">Premium sales</p><p className="m-0 text-[20px] font-bold text-white">{naira(t.get("PREMIUM")?._sum.amountKobo ?? 0)}</p><p className="m-0 text-[12px] text-ink/70">{t.get("PREMIUM")?._count._all ?? 0} payments</p></div>
      </div>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {STATUSES.map((s) => <Link key={s} href={s === "all" ? "/admin/payments" : `/admin/payments?status=${s}`} aria-current={status === s ? "true" : undefined} className={`chip shrink-0 capitalize ${status === s ? "chip-on" : ""}`}>{s}</Link>)}
      </div>
      {!rows.length && <p className="panel m-0 p-4 text-[14px] font-light text-muted">No payments yet.</p>}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {rows.map((p) => (
          <li key={p.id} className="panel flex items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] text-white">{p.kind === "PREMIUM" ? `Premium · ${p.months} month${p.months === 1 ? "" : "s"}` : `${fmtCoins(p.coins)} B-Coins`} · {naira(p.amountKobo)}</span>
              <Link href={`/admin/users/${p.user.id}`} className="block truncate text-[12.5px] font-light text-muted hover:text-primary">{p.user.email} · {timeAgo(p.createdAt)} · {p.reference}{p.channel ? ` · ${p.channel}` : ""}</Link>
            </span>
            <span className={`shrink-0 text-[12.5px] font-semibold capitalize ${p.status === "success" ? "text-primary" : p.status === "failed" ? "text-[#ff9b9b]" : "text-[#ffcf87]"}`}>{p.status}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
