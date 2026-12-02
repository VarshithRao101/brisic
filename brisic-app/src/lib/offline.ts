// Offline listening (a Premium perk): songs are saved in the browser's Cache Storage and played
// from there, so they work with no data. The list of saved songs is kept in localStorage.
// Browser-only module: call these from client components.

import type { Track } from "@/lib/catalog/types";

const CACHE = "brisic-offline-audio-v1";
const LIST = "brisic-offline";
const keyFor = (id: string) => `/offline-audio/${encodeURIComponent(id)}`;

export type SavedSong = { id: string; title: string; artistName: string; artistId: string; durationSec: number; artwork: string | null; savedAt: number };

export const offlineSupported = () => typeof window !== "undefined" && "caches" in window;

export function savedSongs(): SavedSong[] {
  try { return JSON.parse(localStorage.getItem(LIST) || "[]") as SavedSong[]; } catch { return []; }
}
function writeList(list: SavedSong[]) {
  try { localStorage.setItem(LIST, JSON.stringify(list)); } catch {}
  window.dispatchEvent(new Event("brisic-offline-change"));
}
export const isSaved = (id: string) => savedSongs().some((s) => s.id === id);

/** Downloads the song once and keeps it for offline play. */
export async function saveSong(t: Track): Promise<boolean> {
  if (!offlineSupported() || !t.streamUrl) return false;
  const res = await fetch(t.streamUrl, { credentials: "same-origin" });
  if (!res.ok) return false;
  const blob = await res.blob();
  const cache = await caches.open(CACHE);
  await cache.put(keyFor(t.id), new Response(blob, { headers: { "Content-Type": blob.type || "audio/mpeg" } }));
  const song: SavedSong = { id: t.id, title: t.title, artistName: t.artistName, artistId: t.artistId, durationSec: t.durationSec, artwork: t.artwork ?? null, savedAt: Date.now() };
  writeList([song, ...savedSongs().filter((s) => s.id !== t.id)]);
  return true;
}

export async function removeSong(id: string) {
  if (offlineSupported()) await (await caches.open(CACHE)).delete(keyFor(id));
  writeList(savedSongs().filter((s) => s.id !== id));
}

/** A playable local URL for a saved song, or null if it isn't saved. */
export async function offlineUrl(id: string): Promise<string | null> {
  if (!offlineSupported()) return null;
  const hit = await (await caches.open(CACHE)).match(keyFor(id));
  return hit ? URL.createObjectURL(await hit.blob()) : null;
}

/** Removes every saved song (e.g. when Premium ends). */
export async function clearSaved() {
  if (offlineSupported()) await caches.delete(CACHE);
  writeList([]);
}
