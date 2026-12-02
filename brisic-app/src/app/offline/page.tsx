import { OfflinePlayer } from "@/components/offline-player";

export const metadata = { title: "Saved for offline · Brisic" };

/** Songs saved on this phone. Works with no connection (the service worker keeps this page). */
export default function OfflinePage() {
  return <OfflinePlayer />;
}
