"use client";

import { ArrowsClockwise, Key, Plus, Trash, UserPlus } from "@phosphor-icons/react";
import { useState, useTransition } from "react";
import { addMember, changeRole, removeMember, resetMemberPassword } from "@/app/app/settings/actions";
import { EmptyState, Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/parts";
import { cn } from "@/lib/cn";
import { ConfirmDialog, Dialog, FIELD, Field } from "./ui";

type Role = "owner" | "admin" | "member";
export type TeamMember = { id: string; name: string; email: string; role: Role; createdLabel: string; isMe: boolean; lastOwner: boolean };

const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member" };
const ROLE_HINT: Record<Role, string> = {
  owner: "Everything, including other owners.",
  admin: "Everything except changing owners.",
  member: "Uses every module; can't change settings or the team.",
};

/** A readable random password (no lookalike characters). */
function generatePassword(): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint32Array(14);
  crypto.getRandomValues(bytes);
  const s = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4, 9)}-${s.slice(9)}`;
}

function PasswordInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  return (
    <div className="flex gap-2">
      <input
        className={cn(FIELD, "font-mono")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        minLength={8}
        required
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        placeholder="At least 8 characters"
      />
      <Button variant="raised" size="app" onClick={() => onChange(generatePassword())} title="Generate a password">
        <ArrowsClockwise />
        Generate
      </Button>
    </div>
  );
}

function AddMemberDialog({ me, onClose }: { me: { role: Role }; onClose: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState({ name: "", email: "", role: "member" as Role, password: generatePassword() });
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const roles: Role[] = me.role === "owner" ? ["member", "admin", "owner"] : ["member", "admin"];
  return (
    <Dialog title="Add a teammate" onClose={onClose} busy={pending}>
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await addMember(form);
            if ("error" in res) return toast(res.error);
            toast(`Added ${form.name}. Share their temporary password with them.`);
            onClose();
          });
        }}
      >
        <Field label="Name">
          <input className={FIELD} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Jane Doe" required maxLength={80} />
        </Field>
        <Field label="Email">
          <input className={FIELD} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="jane@company.com" required spellCheck={false} />
        </Field>
        <Field label="Role" hint={ROLE_HINT[form.role]}>
          <select className={FIELD} value={form.role} onChange={(e) => set("role", e.target.value as Role)}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Temporary password" hint="They sign in with this email and password. Send it to them privately.">
          <PasswordInput value={form.password} onChange={(v) => set("password", v)} />
        </Field>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={pending || !form.name.trim() || !form.email.trim() || form.password.length < 8}>
            {pending ? "Adding…" : "Add teammate"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function ResetPasswordDialog({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const { toast } = useToast();
  const [password, setPassword] = useState(generatePassword);
  const [pending, startTransition] = useTransition();
  return (
    <Dialog title={`Reset ${member.name}'s password`} onClose={onClose} busy={pending}>
      <form
        className="mt-4 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await resetMemberPassword({ userId: member.id, password });
            if ("error" in res) return toast(res.error);
            toast(`Password reset. ${member.name} was signed out everywhere.`);
            onClose();
          });
        }}
      >
        <p className="text-[13px] text-[var(--o-ink-2)]">
          Set a new temporary password for <b className="font-medium text-[var(--o-ink)]">{member.email}</b>. They&apos;ll be signed out of every device.
        </p>
        <Field label="New password">
          <PasswordInput value={password} onChange={setPassword} autoFocus />
        </Field>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={pending || password.length < 8}>
            {pending ? "Saving…" : "Reset password"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Teammates: list, add, change role, reset password, remove (owners/admins). */
export function TeamSection({ team, me }: { team: TeamMember[]; me: { id: string; role: Role; canManage: boolean } }) {
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const canEdit = (m: TeamMember) => me.canManage && (m.role !== "owner" || me.role === "owner");
  const roleOptions: Role[] = me.role === "owner" ? ["owner", "admin", "member"] : ["admin", "member"];

  const setRole = (m: TeamMember, role: Role) => {
    setPendingId(m.id);
    startTransition(async () => {
      const res = await changeRole({ userId: m.id, role });
      setPendingId(null);
      if ("error" in res) return toast(res.error);
      toast(`${m.name} is now ${ROLE_LABEL[role].toLowerCase() === "admin" ? "an admin" : `a ${ROLE_LABEL[role].toLowerCase()}`}`);
    });
  };

  return (
    <Panel>
      <PanelHead title="Team" count={team.length}>
        {me.canManage && (
          <Button variant="raised" size="app" onClick={() => setAdding(true)}>
            <UserPlus />
            Add teammate
          </Button>
        )}
      </PanelHead>
      {team.length === 0 ? (
        <EmptyState icon={<UserPlus />} title="No teammates yet" action={me.canManage ? <Button variant="ink" size="app" onClick={() => setAdding(true)}><Plus />Add teammate</Button> : undefined}>
          Invite the people you work with. Each teammate signs in with their own email and password.
        </EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="h-10 text-xs text-[var(--o-ink-3)] shadow-[inset_0_-1px_0_var(--o-line)]">
                <th className="pl-5 font-medium">Member</th>
                <th className="w-[150px] font-medium">Role</th>
                <th className="w-[130px] font-medium">Added</th>
                <th className="w-[200px] pr-5" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {team.map((m) => {
                const editable = canEdit(m);
                return (
                  <tr key={m.id} className="h-14 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none hover:bg-[var(--o-hover)]">
                    <td className="pl-5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar name={m.name} size={28} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-[var(--o-ink)]">{m.name}</span>
                            {m.isMe && <span className="rounded-full bg-[var(--o-accent-tint)] px-1.5 text-[11px] leading-[18px] font-medium text-[var(--o-accent)]">You</span>}
                          </div>
                          <div className="truncate text-xs text-[var(--o-ink-3)]">{m.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      {editable && !(m.lastOwner) ? (
                        <select
                          aria-label={`Role for ${m.name}`}
                          className={cn(FIELD, "h-7 w-[120px] pr-1")}
                          value={m.role}
                          disabled={pending && pendingId === m.id}
                          onChange={(e) => setRole(m, e.target.value as Role)}
                        >
                          {(roleOptions.includes(m.role) ? roleOptions : [m.role, ...roleOptions]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABEL[r]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[var(--o-ink-2)]" title={m.lastOwner ? "The workspace needs at least one owner." : undefined}>
                          {ROLE_LABEL[m.role]}
                        </span>
                      )}
                    </td>
                    <td className="text-[var(--o-ink-2)] tabular-nums">{m.createdLabel}</td>
                    <td className="pr-5">
                      {editable && !m.isMe && (
                        <div className="flex justify-end gap-1">
                          <Button variant="quiet" size="xs" onClick={() => setResetting(m)}>
                            <Key />
                            Reset password
                          </Button>
                          {!m.lastOwner && (
                            <Button variant="quiet" size="xs" className="text-[var(--o-bad)]! hover:text-[var(--o-bad)]!" onClick={() => setRemoving(m)} aria-label={`Remove ${m.name}`}>
                              <Trash />
                              Remove
                            </Button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!me.canManage && <p className="px-5 pb-4 text-xs text-[var(--o-ink-3)]">Only owners and admins can change the team.</p>}

      {adding && <AddMemberDialog me={me} onClose={() => setAdding(false)} />}
      {resetting && <ResetPasswordDialog member={resetting} onClose={() => setResetting(null)} />}
      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          confirmLabel="Remove teammate"
          busy={pending}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            startTransition(async () => {
              const res = await removeMember({ userId: removing.id });
              if ("error" in res) return toast(res.error);
              toast(`${removing.name} was removed`);
              setRemoving(null);
            })
          }
        >
          {removing.email} loses access right away and is signed out everywhere. Records they created stay, and API keys they made keep working until you
          revoke them.
        </ConfirmDialog>
      )}
    </Panel>
  );
}
