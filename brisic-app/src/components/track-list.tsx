"use client";

import { useState } from "react";
import Link from "next/link";
import type { Track } from "@/lib/catalog/types";
import { Cover } from "@/components/cover";
import { Icon } from "@/components/icons";
import { useLibrary, usePlayer } from "@/components/app-state";
import { fmtCount, fmtTime } from "@/lib/format";

/** Poster card that plays a song (used for "Recently Played"). */
export function TrackCard({ tracks, index }: { tracks: Track[]; index: number }) {
  const p = usePlayer();
  const t = tracks[index];
  const isCurrent = p.current?.id === t.id;
  return (
    <div className="w-[160px] shrink-0 sm:w-[176px] lg:w-auto">
      <button
        type="button"
        aria-label={`Play ${t.title} by ${t.artistName}`}
        onClick={() => (isCurrent ? p.toggle() : p.playQueue(tracks, index))}
        className="poster relative block w-full border-0 bg-transparent p-0 transition hover:-translate-y-0.5"
      >
        <Cover seed={t.albumId ?? t.id} label={t.title} src={t.artwork} className="!aspect-[176/170]" />
        <span aria-hidden="true" className="play-ring absolute bottom-2 right-2 flex h-[34px] w-[34px] items-center justify-center rounded-full border-2 border-primary bg-black/55 text-[#e9f2ec]">
          <Icon name={isCurrent && p.playing ? "pause" : "play"} size={15} className={isCurrent && p.playing ? "" : "ml-0.5"} />
        </span>
      </button>
      <Link href={`/artist/${t.artistId}`} className="block">
        <p className={`m-0 mt-2.5 truncate text-[15px] leading-tight ${isCurrent ? "text-player" : "text-ink"}`}>{t.title}</p>
        <p className="m-0 mt-0.5 truncate text-[13px] font-light text-muted">{t.artistName}</p>
      </Link>
    </div>
  );
}

/** Play and Shuffle buttons for a list of tracks. */
export function PlayButtons({ tracks, label = "Play", children }: { tracks: Track[]; label?: string; children?: React.ReactNode }) {
  const p = usePlayer();
  if (!tracks.length) return null;
  return (
    <div className="flex items-center gap-2.5">
      <button type="button" className="btn btn-primary !px-7" onClick={() => p.playQueue(tracks, 0)}>
        <Icon name="play" size={18} /> {label}
      </button>
      <button
        type="button" className="btn"
        onClick={() => p.playQueue([...tracks].sort(() => Math.random() - 0.5), 0)}
      >
        <Icon name="shuffle" size={18} /> Shuffle
      </button>
      {children}
    </div>
  );
}

function PlaylistPicker({ track, onClose }: { track: Track; onClose: () => void }) {
  const lib = useLibrary();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-label="Add to playlist" className="panel w-full max-w-md rounded-b-none bg-[#0b1a11] p-5 sm:rounded-b-[20px]" onClick={(e) => e.stopPropagation()}>
        <h3 className="m-0 text-lg font-semibold text-white">Add to playlist</h3>
        <p className="mt-0.5 truncate text-sm font-light text-muted">{track.title} · {track.artistName}</p>
        <form
          className="mt-4 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim() || busy) return;
            setBusy(true);
            const created = await lib.newPlaylist(name);
            if (created) await lib.addTo(created.id, track);
            setBusy(false);
            if (created) onClose();
          }}
        >
          <input className="field !h-11" placeholder="New playlist name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <button className="btn btn-primary shrink-0" disabled={!name.trim() || busy}>Create</button>
        </form>
        <ul className="m-0 mt-3 max-h-64 list-none overflow-y-auto p-0">
          {lib.playlists.length === 0 && <li className="py-3 text-sm font-light text-muted">You have no playlists yet. Create one above.</li>}
          {lib.playlists.map((pl) => (
            <li key={pl.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-xl border-0 bg-transparent px-2 py-2.5 text-left text-[15px] text-ink hover:bg-white/5"
                onClick={async () => { await lib.addTo(pl.id, track); onClose(); }}
              >
                <span className="w-9 shrink-0"><Cover seed={pl.id} className="!rounded-md" /></span>
                <span className="truncate">{pl.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn mt-3 w-full" onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}

/** A list of songs. Tapping a row plays the list from that song. */
export function TrackList({
  tracks, numbered = true, showStreams = true, onRemove, thumb, variant = "default",
}: {
  tracks: Track[]; numbered?: boolean; showStreams?: boolean; onRemove?: (trackId: string) => void;
  /** Artwork shown on every row instead of each track's cover (playlist artwork from the design). */
  thumb?: string | null;
  /** "playlist": rows like the playlist design (bigger art, duration always shown, like in the menu). */
  variant?: "default" | "playlist";
}) {
  const plain = variant === "playlist";
  const p = usePlayer();
  const lib = useLibrary();
  const [menu, setMenu] = useState<string | null>(null);
  const [picking, setPicking] = useState<Track | null>(null);

  if (!tracks.length) return <p className="py-6 text-sm font-light text-muted">No songs here yet.</p>;

  return (
    <>
      <ol className="m-0 list-none p-0">
        {tracks.map((t, i) => {
          const isCurrent = p.current?.id === t.id;
          const likedNow = lib.liked.has(t.id);
          return (
            <li key={t.id + i} className={`group relative flex items-center gap-3 px-2 ${plain ? "border-b border-white/[0.07] py-2.5" : "rounded-xl py-2"} ${isCurrent ? "bg-white/[0.07]" : "hover:bg-white/5"}`}>
              <button
                type="button"
                aria-label={`Play ${t.title} by ${t.artistName}`}
                onClick={() => (isCurrent ? p.toggle() : p.playQueue(tracks, i))}
                className="flex min-w-0 flex-1 items-center gap-3 border-0 bg-transparent p-0 text-left"
              >
                {numbered && (
                  <span className={`w-6 shrink-0 text-center text-[13.5px] tabular-nums ${isCurrent ? "text-player" : "text-muted"}`}>
                    {isCurrent ? <Icon name={p.playing ? "pause" : "play"} size={14} className="mx-auto" /> : i + 1}
                  </span>
                )}
                <span className={`${plain ? "w-[50px]" : "w-11"} shrink-0`}>
                  {thumb && !t.artwork ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
                  ) : (
                    <Cover seed={t.albumId ?? t.id} src={t.artwork} className="!rounded-lg" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-[15px] font-medium ${isCurrent ? "text-player" : "text-white"}`}>{t.title}</span>
                  <span className="block truncate text-[13px] font-light text-muted">{t.artistName}</span>
                </span>
              </button>
              {showStreams && <span className="hidden w-24 shrink-0 text-right text-[13px] font-light tabular-nums text-muted md:block">{fmtCount(t.streams)} streams</span>}
              <span className={`${plain ? "block text-white" : "hidden text-muted sm:block"} w-10 shrink-0 text-right text-[13px] tabular-nums`}>{fmtTime(t.durationSec)}</span>
              {!plain && (
                <button type="button" aria-label={likedNow ? "Remove from Liked Songs" : "Add to Liked Songs"} aria-pressed={likedNow} onClick={() => lib.toggleLike(t)} className={`shrink-0 border-0 bg-transparent p-1.5 ${likedNow ? "text-primary" : "text-muted hover:text-ink"}`}>
                  <Icon name="heart" size={19} fill={likedNow} />
                </button>
              )}
              <button type="button" aria-label="More options" aria-expanded={menu === t.id} onClick={() => setMenu(menu === t.id ? null : t.id)} className="shrink-0 border-0 bg-transparent p-1.5 text-muted hover:text-ink">
                <Icon name="more" size={20} />
              </button>
              {menu === t.id && (
                <>
                  <button type="button" aria-label="Close menu" className="fixed inset-0 z-40 cursor-default border-0 bg-transparent" onClick={() => setMenu(null)} />
                  <div role="menu" className="absolute right-2 top-12 z-50 w-52 overflow-hidden rounded-xl border border-line bg-card py-1 shadow-xl">
                    <button role="menuitem" type="button" className="block w-full border-0 bg-transparent px-4 py-2.5 text-left text-[14.5px] text-ink hover:bg-white/5" onClick={() => { p.enqueue(t); setMenu(null); }}>Add to queue</button>
                    {plain && <button role="menuitem" type="button" className="block w-full border-0 bg-transparent px-4 py-2.5 text-left text-[14.5px] text-ink hover:bg-white/5" onClick={() => { lib.toggleLike(t); setMenu(null); }}>{likedNow ? "Remove from Liked Songs" : "Add to Liked Songs"}</button>}
                    <button role="menuitem" type="button" className="block w-full border-0 bg-transparent px-4 py-2.5 text-left text-[14.5px] text-ink hover:bg-white/5" onClick={() => { setPicking(t); setMenu(null); }}>Add to playlist</button>
                    {t.streamUrl && (lib.isPremium ? (
                      <button role="menuitem" type="button" className="block w-full border-0 bg-transparent px-4 py-2.5 text-left text-[14.5px] text-ink hover:bg-white/5" onClick={() => { void lib.toggleOffline(t); setMenu(null); }}>{lib.offline.has(t.id) ? "Remove from offline" : "Save for offline"}</button>
                    ) : (
                      <Link role="menuitem" href="/premium" className="block px-4 py-2.5 text-[14.5px] text-ink hover:bg-white/5">Save for offline <span className="text-[12px] text-[#f2c94c]">Premium</span></Link>
                    ))}
                    <Link role="menuitem" href={`/artist/${t.artistId}`} className="block px-4 py-2.5 text-[14.5px] text-ink hover:bg-white/5">Go to artist</Link>
                    {t.albumId && <Link role="menuitem" href={`/album/${t.albumId}`} className="block px-4 py-2.5 text-[14.5px] text-ink hover:bg-white/5">Go to album</Link>}
                    {onRemove && (
                      <button role="menuitem" type="button" className="block w-full border-0 bg-transparent px-4 py-2.5 text-left text-[14.5px] text-[#ff9b9b] hover:bg-white/5" onClick={() => { onRemove(t.id); setMenu(null); }}>Remove from this playlist</button>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {picking && <PlaylistPicker track={picking} onClose={() => setPicking(null)} />}
    </>
  );
}
