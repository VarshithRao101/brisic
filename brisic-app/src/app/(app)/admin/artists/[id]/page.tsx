import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { fmtCount, fmtTime, timeAgo, ago } from "@/lib/format";
import { artistMoney, naira } from "@/lib/earnings";
import { listBanks } from "@/lib/paystack";
import { PayoutAccountEditor, RemoveContentButton } from "@/components/admin-clients";

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="panel px-4 py-3">
      <p className="m-0 text-[12.5px] font-light text-muted">{label}</p>
      <p className="m-0 text-[20px] font-bold leading-tight text-white">{value}</p>
      {sub && <p className="m-0 text-[12px] font-light text-ink/70">{sub}</p>}
    </div>
  );
}

/** One artist, everything: profile, money, payout account, payouts, ledger and catalog. */
export default async function AdminArtistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await prisma.artistProfile.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, email: true, name: true, creatorRole: true, createdAt: true } },
      songs: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, albumTitle: true, durationSec: true, plays: true, createdAt: true } },
      videos: { orderBy: { createdAt: "desc" }, select: { id: true, title: true, isLive: true, views: true } },
      exclusives: { select: { id: true, title: true, price: true } },
      merch: { select: { id: true, name: true, priceNaira: true } },
      payouts: { orderBy: { createdAt: "desc" }, take: 30 },
      ledger: { orderBy: { createdAt: "desc" }, take: 60 },
    },
  });
  if (!a) notFound();
  const [money, followers, application, banks] = await Promise.all([
    artistMoney(a.id),
    prisma.follow.count({ where: { artistId: a.id } }),
    prisma.artistApplication.findFirst({ where: { userId: a.user.id, status: "approved" }, orderBy: { createdAt: "desc" }, select: { id: true, legalName: true, phone: true } }),
    listBanks(),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/artists" className="text-[14px] text-primary">← All artists</Link>
      <section className="panel p-4 sm:p-5">
        <h2 className="m-0 text-[24px] font-bold text-white">{a.name}</h2>
        <p className="m-0 text-[14px] text-muted">{a.genre} · {a.user.email} · artist since {ago(a.createdAt).replace(" ago", "")}{a.user.creatorRole !== "artist" ? " · access removed" : ""}{!a.setupDone ? " · setup not finished" : ""}</p>
        {application && <p className="m-0 mt-1 text-[13.5px] text-ink/85">Legal name {application.legalName} · {application.phone} · <Link href={`/admin/applications/${application.id}`} className="text-primary">application</Link></p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/artist/${a.id}`} className="btn btn-sm">Public page</Link>
          <Link href={`/admin/users/${a.user.id}`} className="btn btn-sm">Account</Link>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Balance (owed)" value={naira(money.balanceKobo)} />
        <Stat label="Earned" value={naira(money.earnedKobo)} />
        <Stat label="Paid out" value={naira(money.paidKobo)} sub={money.pendingKobo ? `${naira(money.pendingKobo)} waiting` : undefined} />
        <Stat label="Fans" value={fmtCount(followers)} sub={`${fmtCount(a.songs.reduce((n, s) => n + s.plays, 0))} plays`} />
      </div>

      <section className="panel p-4">
        <h3 className="m-0 mb-1 text-[16px] font-semibold text-white">Payout account</h3>
        {a.payoutAccountNumber ? (
          <p className="m-0 text-[14.5px] text-ink">{a.payoutAccountName} · {a.payoutBankName} · {a.payoutAccountNumber}</p>
        ) : <p className="m-0 text-[14px] text-[#ffcf87]">Not set yet.</p>}
        <PayoutAccountEditor artistId={a.id} banks={banks} current={{ bankName: a.payoutBankName ?? "", bankCode: a.payoutBankCode ?? "", accountNumber: a.payoutAccountNumber ?? "", accountName: a.payoutAccountName ?? "" }} />
      </section>

      <section>
        <h3 className="m-0 mb-2 text-[16px] font-semibold text-white">Payouts</h3>
        {!a.payouts.length ? <p className="m-0 text-[14px] font-light text-muted">None yet.</p> : (
          <ul className="panel m-0 list-none divide-y divide-white/5 p-1">
            {a.payouts.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 text-[14px]">
                <span className="min-w-0 flex-1"><b className="text-white">{naira(p.amountKobo)}</b> <span className="font-light text-muted">· {timeAgo(p.createdAt)}{p.reference ? ` · ${p.reference}` : ""}{p.adminNote ? ` · ${p.adminNote}` : ""}</span></span>
                <span className="shrink-0 text-[13px] capitalize text-ink">{p.status}</span>
              </li>
            ))}
          </ul>
        )}
        {a.payouts.some((p) => p.status === "requested") && <Link href="/admin/payouts" className="btn btn-primary btn-sm mt-2">Go to payouts</Link>}
      </section>

      <section>
        <h3 className="m-0 mb-2 text-[16px] font-semibold text-white">Money history</h3>
        {!a.ledger.length ? <p className="m-0 text-[14px] font-light text-muted">No earnings yet.</p> : (
          <ul className="panel m-0 list-none divide-y divide-white/5 p-1">
            {a.ledger.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2 text-[13.5px]">
                <span className="min-w-0 flex-1 truncate text-ink">{l.note} <span className="font-light text-muted">· {timeAgo(l.createdAt)}</span></span>
                <span className={`shrink-0 font-semibold ${l.amountKobo >= 0 ? "text-primary" : "text-[#ff9b9b]"}`}>{l.amountKobo >= 0 ? "+" : "−"}{naira(Math.abs(l.amountKobo))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="m-0 mb-2 text-[16px] font-semibold text-white">Songs ({a.songs.length})</h3>
        {!a.songs.length ? <p className="m-0 text-[14px] font-light text-muted">No songs yet.</p> : (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {a.songs.map((s) => (
              <li key={s.id} className="panel flex items-center gap-3 px-4 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate text-[14.5px] text-white">{s.title}</span><span className="block text-[12px] text-muted">{s.albumTitle ?? "Single"} · {fmtTime(s.durationSec)} · {fmtCount(s.plays)} plays · {timeAgo(s.createdAt)}</span></span>
                <RemoveContentButton kind="song" id={s.id} title={s.title} />
              </li>
            ))}
          </ul>
        )}
        <p className="m-0 mt-2 text-[13px] font-light text-muted">{a.videos.length} videos · {a.exclusives.length} exclusives · {a.merch.length} merch items. Manage them in <Link href={`/admin/content?q=${encodeURIComponent(a.name)}`} className="text-primary">Content</Link>.</p>
      </section>
    </div>
  );
}
