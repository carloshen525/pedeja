import { redirect } from "next/navigation";
import { requirePageUser } from "@/lib/auth";
import { getHomeForRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await requirePageUser();
  redirect(getHomeForRole(user.role));
}
