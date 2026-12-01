"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/admin", "Overview"],
  ["/admin/applications", "Applications"],
  ["/admin/artists", "Artists"],
  ["/admin/payouts", "Payouts"],
  ["/admin/users", "Users"],
  ["/admin/payments", "Payments"],
  ["/admin/playlists", "Playlists"],
  ["/admin/parties", "Parties"],
  ["/admin/content", "Content"],
] as const;

export function AdminNav({ badges = {} }: { badges?: Record<string, number> }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin sections" className="no-scrollbar -mx-4 mb-5 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {TABS.map(([href, label]) => {
        const on = href === "/admin" ? path === "/admin" : path.startsWith(href);
        const n = badges[href] ?? 0;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`chip shrink-0 ${on ? "chip-on" : ""}`}>
            {label}
            {n > 0 && <span className="ml-1.5 rounded-full bg-[#ff4a4a] px-1.5 text-[11px] font-bold leading-[18px] text-white">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
