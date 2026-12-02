import { NextResponse, type NextRequest } from "next/server";
import { settle } from "@/lib/paystack";
import { siteUrl } from "@/lib/email";

/** Paystack sends the buyer back here after checkout (?reference=…). Confirms with Paystack, then shows /coins. */
export async function GET(req: NextRequest) {
  const reference = (req.nextUrl.searchParams.get("reference") || req.nextUrl.searchParams.get("trxref") || "").slice(0, 100);
  const r = reference ? await settle(reference).catch(() => ({ status: "pending" as const, kind: null })) : { status: "unknown" as const, kind: null };
  const paid = r.status === "success" ? "ok" : r.status;
  // Always back to the main site address (not a per-deploy URL), where the buyer is signed in.
  return NextResponse.redirect(new URL(`${r.kind === "PREMIUM" ? "/premium" : "/coins"}?paid=${paid}`, siteUrl(req.headers)), 303);
}
