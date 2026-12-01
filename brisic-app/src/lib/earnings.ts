// Artist money: what fans spend on an artist (gifts, exclusive unlocks) becomes the artist's
// earnings, minus Brisic's share. Earnings sit in ArtistLedger (kobo); the balance is the sum.
// Artists ask for a payout to the bank account from their application; an admin pays it.
//
//   ARTIST_SHARE_PERCENT  the artist's share of what fans spend (default 70)
//   PAYOUT_MIN_NAIRA      smallest payout an artist can ask for (default 5000)

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const artistSharePercent = () => {
  const n = Number(process.env.ARTIST_SHARE_PERCENT ?? 70);
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : 70;
};
export const payoutMinNaira = () => {
  const n = Number(process.env.PAYOUT_MIN_NAIRA ?? 5000);
  return Number.isFinite(n) && n >= 1 ? Math.round(n) : 5000;
};

/** Kobo the artist earns when a fan spends `coins` B-Coins on them (1 B-Coin = ₦1). */
export const earningKobo = (coins: number) => Math.floor(coins * artistSharePercent());

/** Adds an earning to the artist's ledger inside the same transaction as the fan's spend. */
export async function creditArtist(tx: Prisma.TransactionClient, input: { artistId: string; kind: "GIFT" | "UNLOCK"; coins: number; note: string; refId?: string }) {
  const amountKobo = earningKobo(input.coins);
  if (amountKobo <= 0) return;
  await tx.artistLedger.create({ data: { artistId: input.artistId, kind: input.kind, coins: input.coins, amountKobo, note: input.note, refId: input.refId } });
}

/** Balance, lifetime earnings and paid-out totals, in kobo. */
export async function artistMoney(artistId: string) {
  const [all, earned, paid, pending] = await Promise.all([
    prisma.artistLedger.aggregate({ where: { artistId }, _sum: { amountKobo: true } }),
    prisma.artistLedger.aggregate({ where: { artistId, kind: { in: ["GIFT", "UNLOCK", "ADJUSTMENT"] } }, _sum: { amountKobo: true } }),
    prisma.payoutRequest.aggregate({ where: { artistId, status: "paid" }, _sum: { amountKobo: true } }),
    prisma.payoutRequest.aggregate({ where: { artistId, status: { in: ["requested", "processing"] } }, _sum: { amountKobo: true } }),
  ]);
  return {
    balanceKobo: all._sum.amountKobo ?? 0,
    earnedKobo: earned._sum.amountKobo ?? 0,
    paidKobo: paid._sum.amountKobo ?? 0,
    pendingKobo: pending._sum.amountKobo ?? 0,
  };
}

export const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-US", { minimumFractionDigits: kobo % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
export const maskAccount = (n: string | null | undefined) => (n ? `••••${n.slice(-4)}` : "—");
