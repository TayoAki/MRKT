import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, hasAnyUser } from "@/server/auth";
import { AuthForm } from "../AuthForm";
import { login } from "../actions";

export const metadata: Metadata = { title: "Sign in · MRKT" };
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  if (await getCurrentUser()) redirect("/app");
  if (!(await hasAnyUser())) redirect("/signup");
  const { next } = await searchParams;
  return (
    <AuthForm
      title="Welcome back"
      subtitle="Sign in to your MRKT workspace."
      submitLabel="Sign in"
      action={login}
      next={typeof next === "string" ? next : undefined}
      fields={[
        { name: "email", label: "Email", type: "email", autoComplete: "email", placeholder: "you@company.com", defaultKey: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
      ]}
      footer={<>Forgot your password? Ask your workspace owner to reset it in Settings.</>}
    />
  );
}
