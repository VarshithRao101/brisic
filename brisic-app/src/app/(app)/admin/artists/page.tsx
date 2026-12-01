import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { MUSIC_GENRES } from "@/lib/catalog/genres";
import { fmtCount } from "@/lib/format";
import { naira } from "@/lib/earnings";
import { AdminCreators } from "@/components/studio-clients";

/** Every artist with their catalog and money, plus podcasters and direct invites. */
export default async function AdminArtistsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const has = { contains: q, mode: "insensitive" as const };
  const [artists, balances, podcasters] = await Promise.all([
    prisma.artistProfile.findMany({
      where: q ? { OR: [{ name: has }, { user: { email: has } }] } : {},
      orderBy: { createdAt: "desc" }, take: 200,
      select: {
        id: true, name: true, genre: true, setupDone: true, payoutAccountNumber: true, createdAt: true,
        user: { select: { email: true, creatorRole: true } },
        _count: { select: { songs: true, videos: true } },
        songs: { select: { plays: true } },
      },
    }),
    prisma.artistLedger.groupBy({ by: ["artistId"], _sum: { amountKobo: true } }),
    prisma.user.findMany({ where: { creatorRole: "podcaster" }, select: { id: true, name: true, username: true, email: true, _count: { select: { podcastShows: true } } } }),
  ]);
  const bal = new Map(balances.map((b) => [b.artistId, b._sum.amountKobo ?? 0]));

  return (
    <div className="flex flex-col gap-6">
      <section>
        <form className="mb-3 flex gap-2">
          <input name="q" defaultValue={q} className="field" placeholder="Search artists by name or email" aria-label="Search artists" />
          <button className="btn shrink-0 !h-12">Search</button>
        </form>
        <h2 className="m-0 mb-2 text-[17px] font-semibold text-white">Artists ({artists.length})</h2>
        {!artists.length && <p className="panel m-0 p-4 text-[14px] font-light text-muted">No artists yet. Approve applications to add them.</p>}
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {artists.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/artists/${a.id}`} className="panel flex items-center gap-3 px-4 py-3 hover:border-primary/50">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15.5px] font-medium text-white">
                    {a.name} <span className="text-[12.5px] font-normal text-primary">· {a.genre}</span>
                    {a.user.creatorRole !== "artist" && <span className="ml-1 text-[12px] text-[#ff9b9b]">· access removed</span>}
                    {!a.setupDone && a.user.creatorRole === "artist" && <span className="ml-1 text-[12px] text-[#ffcf87]">· setting up</span>}
                  </span>
                  <span className="block truncate text-[12.5px] font-light text-muted">
                    {a.user.email} · {a._count.songs} songs · {fmtCount(a.songs.reduce((n, s) => n + s.plays, 0))} plays{a.payoutAccountNumber ? "" : " · no payout account"}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[14.5px] font-semibold text-primary">{naira(bal.get(a.id) ?? 0)}</span>
                  <span className="block text-[11.5px] text-muted">balance</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="m-0 mb-2 text-[17px] font-semibold text-white">Podcasters ({podcasters.length})</h2>
        {!podcasters.length ? <p className="m-0 text-[14px] font-light text-muted">None yet. Add one below.</p> : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {podcasters.map((p) => (
              <li key={p.id} className="panel px-4 py-3 text-[14.5px] text-white">{p.name || p.username} <span className="text-[12.5px] font-light text-muted">· {p.email} · {p._count.podcastShows} shows</span></li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="m-0 mb-1 text-[17px] font-semibold text-white">Add a creator directly</h2>
        <p className="m-0 mb-3 text-[13px] font-light text-muted">For podcasters, or an artist you already know. Artists added here give their payout account in their studio.</p>
        <AdminCreators genres={MUSIC_GENRES} creators={[]} />
      </section>
    </div>
  );
}
