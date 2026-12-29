import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getCurrentUser } from "@/lib/auth";
import { getHomeForRole } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getCurrentUser();
  if (user) {
    redirect(getHomeForRole(user.role));
  }

  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : undefined;
  const showDemoCredentials =
    process.env.SHOW_DEMO_CREDENTIALS === "true" ||
    process.env.NODE_ENV !== "production";

  return <LoginForm showDemoCredentials={showDemoCredentials} nextPath={nextPath} />;
}
