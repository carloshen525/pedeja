import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getCurrentAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Painel Master",
};

interface AdminLoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const admin = await getCurrentAdmin();
  if (admin) {
    redirect("/admin/dashboard");
  }

  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : undefined;
  const showDemoCredentials =
    process.env.SHOW_DEMO_CREDENTIALS === "true" ||
    process.env.NODE_ENV !== "production";

  return (
    <AdminLoginForm
      showDemoCredentials={showDemoCredentials}
      nextPath={nextPath}
    />
  );
}
