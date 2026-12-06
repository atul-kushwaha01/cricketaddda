import { redirect } from "next/navigation";

export default function LegacyPlayerProfileRedirect() {
  redirect("/players/profile");
}
