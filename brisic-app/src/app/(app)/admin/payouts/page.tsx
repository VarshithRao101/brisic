import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ago } from "@/lib/format";
import { naira } from "@/lib/earnings";
import { paystackBalance, transfersEnabled } from "@/lib/paystack";
import { PayoutActions } from "@/components/admin-clients";

/** Payout queue: artists asking to be paid. Pay by bank and mark paid, or send with Paystack. */
export default async function AdminPayoutsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const history = (await searchParams).view === "history";
  const [rows, owed, balance] = await Promise.all([
    prisma.payoutRequest.findMany({
      where: history ? { status: { in: ["paid", "rejected", "failed"] } } : { status: { in: ["requested", "processing"] } },
      orderBy: { createdAt: history ? "desc" : "asc" }, take: 100,
      include: { artist: { select: { id: true, name: true } } },
    }),
    prisma.artistLedger.aggregate({ _sum: { amountKobo: true } }),
    paystackBalance(),
  ]);
  const paystack = transfersEnabled();
  const waiting = rows.filter((r) => r.status === "requested").reduce((n, r) => n + r.amountKobo, 0);

  return (
    <>
      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="panel px-4 py-3"><p className="m-0 text-[12.5px] font-light text-muted">Waiting to be paid</p><p className="m-0 text-[20px] font-bold text-white">{naira(waiting)}</p></div>
        <div className="panel px-4 py-3"><p className="m-0 text-[12.5px] font-light text-muted">All artist balances</p><p className="m-0 text-[20px] font-bold text-white">{naira(owed._sum.amountKobo ?? 0)}</p></div>
        <div className="panel px-4 py-3"><p className="m-0 text-[12.5px] font-light text-muted">Paystack balance</p><p className="m-0 text-[20px] font-bold text-white">{balance === null ? "—" : `₦${balance.toLocaleString("en-US")}`}</p></div>
      </div>
      <p className="m-0 mb-3 text-[13px] font-light text-muted">
        {paystack ? "“Send with Paystack” pays from your Paystack balance; it's marked paid when Paystack confirms." : "Send the money from your bank, then press “I paid it by bank” with the transfer reference. To pay from Paystack instead, turn on Paystack Transfers (PAYSTACK_TRANSFERS=on)."}
      </p>
      <div className="mb-3 flex gap-2">
        <Link href="/admin/payouts" aria-current={!history ? "true" : undefined} className={`chip ${!history ? "chip-on" : ""}`}>To pay</Link>
        <Link href="/admin/payouts?view=history" aria-current={history ? "true" : undefined} className={`chip ${history ? "chip-on" : ""}`}>History</Link>
      </div>
      {!rows.length && <p className="panel m-0 p-4 text-[14px] font-light text-muted">{history ? "No payouts yet." : "Nothing to pay right now."}</p>}
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {rows.map((p) => (
          <li key={p.id} className="panel px-4 py-3">
            <div className="flex items-start gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] font-bold text-white">{naira(p.amountKobo)}</span>
                <Link href={`/admin/artists/${p.artist.id}`} className="block truncate text-[14px] text-primary">{p.artist.name}</Link>
                <span className="block text-[13px] text-ink/90">{p.accountName} · {p.bankName} · {p.accountNumber}</span>
                <span className="block text-[12px] font-light text-muted">asked {ago(p.createdAt)}{p.reference ? ` · ref ${p.reference}` : ""}{p.adminNote ? ` · ${p.adminNote}` : ""}{p.processedBy ? ` · by ${p.processedBy}` : ""}</span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold capitalize text-ink">{p.status === "processing" ? "sending…" : p.status}</span>
            </div>
            {p.status === "requested" && <PayoutActions id={p.id} artistName={p.artist.name} amount={naira(p.amountKobo)} paystack={paystack && !!p.bankCode} />}
          </li>
        ))}
      </ul>
    </>
  );
}
