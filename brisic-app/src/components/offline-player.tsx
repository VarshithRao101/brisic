"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { offlineUrl, removeSong, savedSongs, type SavedSong } from "@/lib/offline";
import { fmtTime } from "@/lib/format";
import { Icon } from "@/components/icons";

/** Plays the songs saved on this phone, straight from local storage (no data needed). */
export function OfflinePlayer() {
  const [songs, setSongs] = useState<SavedSong[]>([]);
  const [online, setOnline] = useState(true);
  const [current, setCurrent] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const urlRef = useRef<string | null>(null);

  // The saved list lives in browser storage, which is only readable after hydration.
  useEffect(() => {
    const load = () => setSongs(savedSongs());
    const net = () => setOnline(navigator.onLine);
    load(); net();
    window.addEventListener("brisic-offline-change", load);
    window.addEventListener("online", net);
    window.addEventListener("offline", net);
    return () => {
      window.removeEventListener("brisic-offline-change", load);
      window.removeEventListener("online", net);
      window.removeEventListener("offline", net);
    };
  }, []);

  const play = async (i: number) => {
    const s = songs[i];
    const a = audio.current;
    if (!s || !a) return;
    const url = await offlineUrl(s.id);
    if (!url) return;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = url;
    a.src = url;
    setCurrent(i);
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    try {
      if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.artistName });
    } catch {}
  };

  const total = songs.reduce((n, s) => n + s.durationSec, 0);

  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-16 pt-6 sm:px-6">
      <div className="flex items-center gap-3">
        <Image src="/assets/logo-b-glow.png" alt="" width={456} height={656} className="h-10 w-auto" />
        <div>
          <h1 className="m-0 text-[24px] font-bold text-white">Saved for offline</h1>
          <p className="m-0 text-[13px] font-light text-muted">{songs.length} {songs.length === 1 ? "song" : "songs"} · {fmtTime(total)} · plays without data</p>
        </div>
      </div>
      {!online && <p className="panel m-0 mt-4 px-4 py-3 text-[14px] text-[#ffcf87]">You&apos;re offline. Your saved songs still play.</p>}
      {online && <Link href="/library" className="btn btn-sm mt-4">Back to Brisic</Link>}

      {!songs.length ? (
        <div className="panel mt-5 p-6 text-center">
          <p className="m-0 text-[16px] font-semibold text-white">No songs saved yet</p>
          <p className="m-0 mt-1 text-[14px] font-light text-muted">With Premium, open any song&apos;s menu and choose “Save for offline”.</p>
        </div>
      ) : (
        <>
          <button type="button" className="btn btn-primary mt-5" onClick={() => play(0)}><Icon name="play" size={18} /> Play all</button>
          <ol className="m-0 mt-4 list-none p-0">
            {songs.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 border-b border-white/[0.06] py-2">
                <button type="button" onClick={() => (current === i && playing ? audio.current?.pause() : play(i))} className="flex min-w-0 flex-1 items-center gap-3 border-0 bg-transparent p-0 text-left">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-primary/25 text-primary" style={{ background: "radial-gradient(circle at 50% 40%, #1f4a2a, #0b1a10)" }}>
                    <Icon name={current === i && playing ? "pause" : "play"} size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className={`block truncate text-[15px] font-medium ${current === i ? "text-primary" : "text-white"}`}>{s.title}</span>
                    <span className="block truncate text-[12.5px] font-light text-muted">{s.artistName} · {fmtTime(s.durationSec)}</span>
                  </span>
                </button>
                <button type="button" aria-label={`Remove ${s.title} from this phone`} onClick={() => removeSong(s.id)} className="shrink-0 border-0 bg-transparent p-2 text-muted hover:text-ink"><Icon name="trash" size={18} /></button>
              </li>
            ))}
          </ol>
        </>
      )}
      <audio
        ref={audio}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { if (current !== null && current < songs.length - 1) void play(current + 1); else setPlaying(false); }}
        controls={current !== null}
        className="mt-5 w-full"
      />
    </main>
  );
}
