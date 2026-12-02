"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Track } from "@/lib/catalog/types";
import { clearSaved, isSaved, offlineSupported, offlineUrl, removeSong, saveSong, savedSongs } from "@/lib/offline";
import { addToPlaylist, createPlaylist, recordPlay, setFollowing, setLiked, fetchAutoplayTracks } from "@/app/actions";

const snapOf = (t: Track) => ({ id: t.id, title: t.title, artistId: t.artistId, artistName: t.artistName, durationSec: t.durationSec });

// ───────────── Toast ─────────────

const ToastCtx = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

// ───────────── Library (likes, follows, playlists, coins) ─────────────

export type LibraryInitial = {
  liked: string[];
  followed: string[];
  playlists: { id: string; name: string }[];
  coins: number;
  isPremium: boolean;
  /** Playback settings from Settings (fade, preload next, autoplay similar). */
  playback: { crossfade: boolean; gapless: boolean; autoplay: boolean };
};

type Library = {
  liked: Set<string>;
  followed: Set<string>;
  playlists: { id: string; name: string }[];
  coins: number;
  setCoins: (n: number) => void;
  toggleLike: (t: Track) => void;
  toggleFollow: (artistId: string, artistName: string) => void;
  newPlaylist: (name: string) => Promise<{ id: string; name: string } | null>;
  addTo: (playlistId: string, t: Track) => Promise<void>;
  isPremium: boolean;
  /** Song ids saved on this phone for offline listening (Premium). */
  offline: Set<string>;
  toggleOffline: (t: Track) => Promise<void>;
};
const LibraryCtx = createContext<Library | null>(null);
export const useLibrary = () => {
  const v = useContext(LibraryCtx);
  if (!v) throw new Error("useLibrary outside provider");
  return v;
};

// ───────────── Player ─────────────

type Player = {
  queue: Track[];
  index: number;
  current: Track | null;
  playing: boolean;
  position: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  /** 0 to 1. */
  volume: number;
  /** False while the catalog has no audio URLs; progress is then simulated. */
  hasAudio: boolean;
  playQueue: (tracks: Track[], start?: number) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  jump: (i: number) => void;
  enqueue: (t: Track) => void;
  removeAt: (i: number) => void;
  clearUpNext: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (v: number) => void;
};
const PlayerCtx = createContext<Player | null>(null);
export const usePlayer = () => {
  const v = useContext(PlayerCtx);
  if (!v) throw new Error("usePlayer outside provider");
  return v;
};

const STORE = "brisic-player";

export function AppState({ initial, children }: { initial: LibraryInitial; children: ReactNode }) {
  // Toast
  const [toast, setToast] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  // Library
  const [liked, setLikedSet] = useState(() => new Set(initial.liked));
  const [followed, setFollowedSet] = useState(() => new Set(initial.followed));
  const [playlists, setPlaylists] = useState(initial.playlists);
  const [coins, setCoins] = useState(initial.coins);
  // When the server sends fresh library data (after a navigation or refresh), adopt it.
  const syncKey = [
    initial.liked.join("|"),
    initial.followed.join("|"),
    initial.playlists.map((p) => p.id + p.name).join("|"),
    initial.coins,
  ].join("#");
  const [lastSync, setLastSync] = useState(syncKey);
  if (lastSync !== syncKey) {
    setLastSync(syncKey);
    setLikedSet(new Set(initial.liked));
    setFollowedSet(new Set(initial.followed));
    setPlaylists(initial.playlists);
    setCoins(initial.coins);
  }

  const flip = (set: Set<string>, id: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(id); else next.delete(id);
    return next;
  };

  const toggleLike = useCallback((t: Track) => {
    const on = !liked.has(t.id);
    setLikedSet((s) => flip(s, t.id, on));
    showToast(on ? "Added to Liked Songs" : "Removed from Liked Songs");
    setLiked(snapOf(t), on).catch(() => {
      setLikedSet((s) => flip(s, t.id, !on));
      showToast("Could not save. Check your connection.");
    });
  }, [liked, showToast]);

  const toggleFollow = useCallback((artistId: string, artistName: string) => {
    const on = !followed.has(artistId);
    setFollowedSet((s) => flip(s, artistId, on));
    showToast(on ? `Following ${artistName}` : `Unfollowed ${artistName}`);
    setFollowing(artistId, artistName, on).catch(() => {
      setFollowedSet((s) => flip(s, artistId, !on));
      showToast("Could not save. Check your connection.");
    });
  }, [followed, showToast]);

  const newPlaylist = useCallback(async (name: string) => {
    const r = await createPlaylist(name).catch(() => null);
    if (!r || !r.ok) {
      showToast(r && !r.ok ? r.error : "Could not create the playlist.");
      return null;
    }
    setPlaylists((p) => [{ id: r.id, name: r.name }, ...p]);
    return { id: r.id, name: r.name };
  }, [showToast]);

  // Offline listening (Premium): which songs are saved on this phone.
  const [offline, setOffline] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const load = () => setOffline(new Set(savedSongs().map((s) => s.id)));
    load();
    // Premium ended: free the space the saved songs used.
    if (!initial.isPremium && savedSongs().length) void clearSaved();
    window.addEventListener("brisic-offline-change", load);
    return () => window.removeEventListener("brisic-offline-change", load);
  }, [initial.isPremium]);
  const toggleOffline = useCallback(async (t: Track) => {
    if (!initial.isPremium) { showToast("Saving songs for offline is a Premium perk"); return; }
    if (!offlineSupported()) { showToast("This browser can't save songs for offline"); return; }
    if (isSaved(t.id)) { await removeSong(t.id); showToast("Removed from offline"); return; }
    showToast("Saving for offline…");
    const ok = await saveSong(t).catch(() => false);
    showToast(ok ? "Saved. It plays without data." : "Couldn't save it. Check your connection and space.");
  }, [initial.isPremium, showToast]);

  const addTo = useCallback(async (playlistId: string, t: Track) => {
    const r = await addToPlaylist(playlistId, snapOf(t)).catch(() => null);
    showToast(r?.ok ? "Added to playlist" : "Could not add to the playlist.");
  }, [showToast]);

  // Player
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [volume, setVolume] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadRef = useRef<HTMLAudioElement | null>(null);
  const fading = useRef<ReturnType<typeof setInterval> | null>(null);
  const pb = initial.playback;
  const [loadingMore, setLoadingMore] = useState(false);
  const restored = useRef(false);
  const current = queue[index] ?? null;
  const streamUrl = current?.streamUrl ?? null;

  // Restore the last queue (paused) after first load. Browser storage is only
  // readable after hydration, so this has to run in an effect.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) {
        const saved = JSON.parse(raw) as { queue: Track[]; index: number };
        if (Array.isArray(saved.queue) && saved.queue.length) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setQueue(saved.queue);
          setIndex(Math.min(saved.index || 0, saved.queue.length - 1));
        }
      }
    } catch {}
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try { localStorage.setItem(STORE, JSON.stringify({ queue: queue.slice(0, 100), index })); } catch {}
  }, [queue, index]);

  const next = useCallback(() => {
    setPosition(0);
    if (queue.length === 0) return;
    if (shuffle && queue.length > 1) {
      let r = index;
      while (r === index) r = Math.floor(Math.random() * queue.length);
      setIndex(r);
    } else if (index < queue.length - 1) {
      setIndex(index + 1);
    } else if (repeat === "all") {
      setIndex(0);
    } else if (pb.autoplay && !loadingMore && queue[index]) {
      // Queue finished: keep going with similar songs from Brisic.
      setLoadingMore(true);
      fetchAutoplayTracks(queue[index].id, queue.map((t) => t.id))
        .then((more) => {
          if (!more.length) { setPlaying(false); return; }
          setQueue((q) => [...q, ...more]);
          setIndex(index + 1);
        })
        .catch(() => setPlaying(false))
        .finally(() => setLoadingMore(false));
    } else {
      setPlaying(false);
    }
  }, [queue, shuffle, index, repeat, pb.autoplay, loadingMore]);

  /** A song reached its end on its own: repeat it, or move on. */
  const finished = useCallback(() => {
    if (repeat === "one") {
      setPosition(0);
      if (audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play().catch(() => {}); }
      return;
    }
    next();
  }, [repeat, next]);

  const prev = useCallback(() => {
    if (position > 3 || index === 0) {
      setPosition(0);
      if (audioRef.current) audioRef.current.currentTime = 0;
    } else {
      setPosition(0);
      setIndex((i) => Math.max(0, i - 1));
    }
  }, [position, index]);

  // Real audio, when the catalog provides a stream URL.
  useEffect(() => {
    if (!audioRef.current) {
      const a = new Audio();
      a.preload = "metadata";
      audioRef.current = a;
    }
    const a = audioRef.current;
    const onTime = () => {
      setPosition(a.currentTime);
      if (pb.crossfade && a.duration && isFinite(a.duration)) {
        const left = a.duration - a.currentTime;
        if (left < 3 && !fading.current) a.volume = Math.max(0, volume * (left / 3));
      }
    };
    const onEnd = () => finished();
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("ended", onEnd);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("ended", onEnd);
    };
  }, [finished, pb.crossfade, volume]);

  useEffect(() => {
    if (audioRef.current && !fading.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    if (!streamUrl) {
      a.pause();
      a.removeAttribute("src");
      return;
    }
    const fresh = a.dataset.track !== current?.id;
    if (fresh) {
      a.dataset.track = current?.id ?? "";
      if (current && offline.has(current.id)) {
        const id = current.id;
        void offlineUrl(id).then((u) => { if (a.dataset.track === id) { a.src = u ?? streamUrl; if (playing) a.play().catch(() => setPlaying(false)); } });
        return;
      }
      a.src = streamUrl;
    }
    if (playing) {
      if (fresh && pb.crossfade) {
        if (fading.current) clearInterval(fading.current);
        a.volume = 0;
        let step = 0;
        fading.current = setInterval(() => {
          step++;
          a.volume = Math.min(volume, (volume * step) / 20);
          if (step >= 20 && fading.current) { clearInterval(fading.current); fading.current = null; }
        }, 100);
      } else if (fresh) {
        a.volume = volume;
      }
      a.play().catch(() => setPlaying(false));
    } else a.pause();
  }, [streamUrl, playing, current, pb.crossfade, volume, offline]);

  // "Load the next song early": start downloading the next song while this one plays.
  const nextUrl = queue[index + 1]?.streamUrl ?? null;
  useEffect(() => {
    if (!pb.gapless || !nextUrl || !playing) return;
    if (!preloadRef.current) preloadRef.current = new Audio();
    const pre = preloadRef.current;
    pre.preload = "auto";
    if (!pre.src.endsWith(nextUrl)) { pre.src = nextUrl; pre.load(); }
  }, [pb.gapless, nextUrl, playing]);

  // A song without an audio file (e.g. removed by the artist) is skipped instead of faked.
  useEffect(() => {
    if (!playing || !current || streamUrl) return;
    const title = current.title;
    const id = setTimeout(() => { showToast(`"${title}" isn't available any more`); next(); }, 300);
    return () => clearTimeout(id);
  }, [playing, current, streamUrl, next, showToast]);

  // Listening history + lock-screen metadata.
  const lastRecorded = useRef("");
  useEffect(() => {
    if (!playing || !current) return;
    if (lastRecorded.current !== current.id) {
      lastRecorded.current = current.id;
      recordPlay(snapOf(current)).catch(() => {});
    }
    try {
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: current.title, artist: current.artistName, album: current.albumTitle ?? "" });
      }
    } catch {}
  }, [playing, current]);

  const player = useMemo<Player>(() => ({
    queue, index, current, playing, position, shuffle, repeat, volume,
    hasAudio: !!streamUrl,
    playQueue: (tracks, start = 0) => {
      if (!tracks.length) return;
      setQueue(tracks);
      setIndex(Math.max(0, Math.min(start, tracks.length - 1)));
      setPosition(0);
      setPlaying(true);
    },
    toggle: () => { if (current) setPlaying((p) => !p); },
    next, prev,
    seek: (sec) => {
      setPosition(sec);
      if (audioRef.current && streamUrl) audioRef.current.currentTime = sec;
    },
    jump: (i) => { setIndex(i); setPosition(0); setPlaying(true); },
    enqueue: (t) => {
      setQueue((q) => (q.some((x) => x.id === t.id) ? q : [...q, t]));
      showToast("Added to queue");
    },
    removeAt: (i) => {
      setQueue((q) => q.filter((_, n) => n !== i));
      setIndex((cur) => (i < cur ? cur - 1 : cur));
    },
    clearUpNext: () => setQueue((q) => q.slice(0, index + 1)),
    toggleShuffle: () => setShuffle((s) => !s),
    cycleRepeat: () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
    setVolume: (v) => setVolume(Math.max(0, Math.min(1, v))),
  }), [queue, index, current, playing, position, shuffle, repeat, volume, streamUrl, next, prev, showToast]);

  const library = useMemo<Library>(
    () => ({ liked, followed, playlists, coins, setCoins, toggleLike, toggleFollow, newPlaylist, addTo, isPremium: initial.isPremium, offline, toggleOffline }),
    [liked, followed, playlists, coins, toggleLike, toggleFollow, newPlaylist, addTo, initial.isPremium, offline, toggleOffline],
  );

  return (
    <ToastCtx.Provider value={showToast}>
      <LibraryCtx.Provider value={library}>
        <PlayerCtx.Provider value={player}>
          {children}
          <div
            role="status"
            aria-live="polite"
            className={`pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 rounded-full bg-white px-4 py-2 text-sm font-medium text-black shadow-lg transition-all duration-200 bottom-40 lg:bottom-28 ${toast ? "opacity-100" : "translate-y-2 opacity-0"}`}
          >
            {toast}
          </div>
        </PlayerCtx.Provider>
      </LibraryCtx.Provider>
    </ToastCtx.Provider>
  );
}
