import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { isAdminEmail } from "@/lib/creators";
import { fmtCoins, ago } from "@/lib/format";

/** Every account: search, role, coins, Premium and when they joined. */
export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const role = ["listener", "artist", "podcaster", "premium"].includes(sp.role ?? "") ? sp.role! : "";
  const has = { contains: q, mode: "insensitive" as const };
  const where = {
    ...(q ? { OR: [{ email: has }, { name: has }, { username: has }] } : {}),
    ...(role === "listener" ? { creatorRole: null } : role === "premium" ? { isPremium: true } : role ? { creatorRole: role } : {}),
  };
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where, orderBy: { createdAt: "desc" }, take: 100,
      select: { id: true, name: true, username: true, email: true, creatorRole: true, isPremium: true, coins: true, createdAt: true, artistProfile: { select: { name: true } } },
    }),
    prisma.user.count({ where }),
  ]);

  return (
    <>
      <form className="mb-3 flex gap-2">
        {role && <input type="hidden" name="role" value={role} />}
        <input name="q" defaultValue={q} className="field" placeholder="Search by email, name or username" aria-label="Search users" />
        <button className="btn shrink-0 !h-12">Search</button>
      </form>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {[["", "Everyone"], ["listener", "Listeners"], ["artist", "Artists"], ["podcaster", "Podcasters"], ["premium", "Premium"]].map(([r, l]) => (
          <Link key={r} href={`/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), ...(r ? { role: r } : {}) })}`} aria-current={role === r ? "true" : undefined} className={`chip shrink-0 ${role === r ? "chip-on" : ""}`}>{l}</Link>
        ))}
      </div>
      <p className="m-0 mb-2 text-[13px] text-muted">{total} {total === 1 ? "account" : "accounts"}{total > 100 ? " (newest 100 shown)" : ""}</p>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {users.map((u) => (
          <li key={u.id}>
            <Link href={`/admin/users/${u.id}`} className="panel flex items-center gap-3 px-4 py-2.5 hover:border-primary/50">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] text-white">
                  {u.artistProfile?.name || u.name || u.username || "No name"}
                  <span className="ml-1.5 text-[12px] capitalize text-primary">{isAdminEmail(u.email) ? "admin" : u.creatorRole ?? "listener"}{u.isPremium ? " · premium" : ""}</span>
                </span>
                <span className="block truncate text-[12.5px] font-light text-muted">{u.email} · joined {ago(u.createdAt)}</span>
              </span>
              <span className="shrink-0 text-[13.5px] font-semibold text-[#f2c94c]">{fmtCoins(u.coins)} B</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
