import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, hasAnyUser } from "@/server/auth";
import { AuthForm } from "../AuthForm";
import { signup } from "../actions";

export const metadata: Metadata = { title: "Create your workspace · MRKT" };
export const instant = false;

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/app");
  if (await hasAnyUser()) redirect("/login");
  return (
    <AuthForm
      title="Create your workspace"
      subtitle="You'll be the owner. Invite your team from Settings once you're in."
      submitLabel="Create workspace"
      action={signup}
      fields={[
        { name: "name", label: "Your name", autoComplete: "name", placeholder: "Ana Ruiz", defaultKey: "name" },
        { name: "email", label: "Work email", type: "email", autoComplete: "email", placeholder: "you@company.com", defaultKey: "email" },
        { name: "password", label: "Password", type: "password", autoComplete: "new-password", placeholder: "At least 8 characters" },
        { name: "workspace", label: "Workspace name", autoComplete: "organization", placeholder: "Northwind Studio", defaultKey: "workspace" },
      ]}
      footer={
        <>
          Already set up? <Link href="/login" className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4">Sign in</Link>
        </>
      }
    />
  );
}
