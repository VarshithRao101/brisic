import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/creators";
import { fmtCoins, fmtCount, timeAgo } from "@/lib/format";
import { naira } from "@/lib/earnings";

/** One account in full: role, coins and coin history, payments, gifts and listening. */
export default async function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, username: true, email: true, emailVerified: true, image: true, creatorRole: true, isPremium: true, premiumUntil: true, coins: true, createdAt: true,
      accounts: { select: { provider: true } },
      artistProfile: { select: { id: true, name: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 20 },
      _count: { select: { likes: true, follows: true, playlists: true, history: true } },
    },
  });
  if (!u) notFound();
  const [ledger, gifts, applications] = await Promise.all([
    prisma.coinTransaction.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.gift.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 20 }),
    prisma.artistApplication.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, select: { id: true, status: true, stageName: true, createdAt: true } }),
  ]);
  const signIn = [u.accounts.length ? u.accounts.map((a) => a.provider).join(", ") : null, "email"].filter(Boolean)[0];

  return (
    <div className="flex flex-col gap-4">
      <Link href="/admin/users" className="text-[14px] text-primary">← All users</Link>
      <section className="panel p-4 sm:p-5">
        <h2 className="m-0 text-[22px] font-bold text-white">{u.name || u.username || "No name"}</h2>
        <p className="m-0 text-[14px] text-muted">@{u.username} · {u.email}{u.emailVerified ? " (confirmed)" : ""} · signs in with {signIn}</p>
        <p className="m-0 mt-1 text-[14px] capitalize text-primary">
          {isAdminEmail(u.email) ? "admin" : u.creatorRole ?? "listener"}
          {u.isPremium ? ` · premium${u.premiumUntil ? ` until ${u.premiumUntil.toLocaleDateString("en-GB")}` : ""}` : ""}
        </p>
        <p className="m-0 mt-1 text-[13px] font-light text-muted">Joined {timeAgo(u.createdAt)} · {fmtCount(u._count.history)} plays kept · {u._count.likes} likes · {u._count.follows} following · {u._count.playlists} playlists</p>
        {u.artistProfile && <Link href={`/admin/artists/${u.artistProfile.id}`} className="btn btn-sm mt-3">Artist: {u.artistProfile.name}</Link>}
        {applications.map((a) => <Link key={a.id} href={`/admin/applications/${a.id}`} className="btn btn-sm ml-2 mt-3">Application · {a.status}</Link>)}
      </section>

      <section className="panel p-4">
        <h3 className="m-0 text-[16px] font-semibold text-white">B-Coins: {fmtCoins(u.coins)}</h3>
        {!ledger.length ? <p className="m-0 mt-1 text-[14px] font-light text-muted">No coin activity.</p> : (
          <ul className="m-0 mt-2 list-none divide-y divide-white/5 p-0">
            {ledger.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2 text-[13.5px]">
                <span className="min-w-0 flex-1 truncate text-ink">{t.note} <span className="font-light text-muted">· {timeAgo(t.createdAt)}</span></span>
                <span className={`shrink-0 font-semibold ${t.amount >= 0 ? "text-primary" : "text-[#ff9b9b]"}`}>{t.amount >= 0 ? "+" : "−"}{fmtCoins(Math.abs(t.amount))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-4">
        <h3 className="m-0 text-[16px] font-semibold text-white">Payments</h3>
        {!u.payments.length ? <p className="m-0 mt-1 text-[14px] font-light text-muted">No payments.</p> : (
          <ul className="m-0 mt-2 list-none divide-y divide-white/5 p-0">
            {u.payments.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2 text-[13.5px]">
                <span className="min-w-0 flex-1 truncate text-ink">{p.kind === "PREMIUM" ? `Premium · ${p.months} month${p.months === 1 ? "" : "s"}` : `${fmtCoins(p.coins)} B-Coins`} <span className="font-light text-muted">· {timeAgo(p.createdAt)} · {p.reference}</span></span>
                <span className="shrink-0 text-ink">{naira(p.amountKobo)}</span>
                <span className={`w-16 shrink-0 text-right text-[12.5px] font-semibold capitalize ${p.status === "success" ? "text-primary" : p.status === "failed" ? "text-[#ff9b9b]" : "text-[#ffcf87]"}`}>{p.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-4">
        <h3 className="m-0 text-[16px] font-semibold text-white">Gifts sent</h3>
        {!gifts.length ? <p className="m-0 mt-1 text-[14px] font-light text-muted">None.</p> : (
          <ul className="m-0 mt-2 list-none divide-y divide-white/5 p-0">
            {gifts.map((g) => (
              <li key={g.id} className="py-2 text-[13.5px] text-ink">{g.quantity} × {g.giftName} to {g.artistName} · {fmtCoins(g.coins)} B <span className="font-light text-muted">· {timeAgo(g.createdAt)}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
