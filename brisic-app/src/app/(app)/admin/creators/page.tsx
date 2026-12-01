import { redirect } from "next/navigation";

/** Creators now live under Admin → Artists. */
export default function AdminCreatorsPage() {
  redirect("/admin/artists");
}
