import type { Metadata } from "next";
import { UsersView } from "@/components/users/users-view";
import { requirePageRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Usuários",
};

export default async function UsersPage() {
  await requirePageRole(["ADMIN"]);
  return <UsersView />;
}
