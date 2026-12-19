"use client";

import { Eye, Lightning, PencilSimple, Plus, Target, Trash } from "@phosphor-icons/react";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { deleteGoal, saveGoal } from "@/app/app/analytics/actions";
import { EmptyState, Panel, PanelHead } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { Seg } from "@/components/ui/Seg";
import { formatNumber, formatPercent } from "@/lib/format";
import { MODULES } from "@/lib/modules";
import { useDashboard } from "./analytics-state";
import { Dialog } from "./InstallDialog";
import type { GoalStat } from "./types";

const TONE = MODULES.analytics.tone;

const FIELD =
  "h-8 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow placeholder:text-[var(--o-ink-4)] focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

function Label({ text, hint, children }: { text: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-xs font-medium text-[var(--o-ink-2)]">{text}</span>
      {children}
      {hint && <span className="text-xs text-[var(--o-ink-3)]">{hint}</span>}
    </label>
  );
}

type Editing = { id?: string; name: string; type: "path" | "event"; value: string };

/** Umami goals (SITE_SPEC 7.9): converted visitors / all visitors for each page or event goal. */
export function Goals() {
  const { data } = useDashboard();
  const { toast } = useToast();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [, startTransition] = useTransition();
  const [goals, removeOptimistic] = useOptimistic(data.goals, (list: GoalStat[], id: string) => list.filter((g) => g.id !== id));

  const remove = (g: GoalStat) => {
    setEditing(null);
    startTransition(async () => {
      removeOptimistic(g.id);
      const res = await deleteGoal(g.id);
      toast("error" in res ? res.error : `Deleted “${g.name}”`);
    });
  };

  return (
    <Panel className="mt-4">
      <PanelHead title="Goals" count={goals.length}>
        <Button variant="raised" size="sm" onClick={() => setEditing({ name: "", type: "path", value: "" })}>
          <Plus weight="bold" />
          Add goal
        </Button>
      </PanelHead>
      {goals.length === 0 ? (
        <EmptyState
          icon={<Target />}
          title="No goals yet"
          action={
            <Button variant="ink" size="app" onClick={() => setEditing({ name: "", type: "path", value: "" })}>
              <Plus weight="bold" />
              Add a goal
            </Button>
          }
        >
          Count visitors who reach a page, like /pricing, or trigger an event, like signup, and see the share that converts.
        </EmptyState>
      ) : (
        <ul>
          {goals.map((g) => {
            const rate = g.total ? g.converted / g.total : 0;
            const I = g.type === "event" ? Lightning : Eye;
            return (
              <li
                key={g.id}
                className="group grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-6 gap-y-2 px-5 py-3.5 shadow-[inset_0_-1px_0_var(--o-line)] last:shadow-none sm:grid-cols-[minmax(0,1fr)_minmax(160px,320px)_72px_auto]"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-[var(--o-ink)]">{g.name}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--o-ink-3)]">
                    <I size={13} />
                    {g.type === "event" ? "Event" : "Page view"} <span className="truncate font-mono">{g.value}</span>
                  </div>
                </div>
                <div className="order-last col-span-3 sm:order-none sm:col-span-1">
                  <div className="mb-1.5 text-[13px] text-[var(--o-ink-2)] tabular-nums">
                    {formatNumber(g.converted)} / {formatNumber(g.total)}
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--o-track)]">
                    <div className="h-full origin-left animate-fill rounded-full" style={{ width: `${rate > 0 ? Math.max(0.5, rate * 100) : 0}%`, background: TONE }} />
                  </div>
                </div>
                <span className="text-right text-[15px] font-bold text-[var(--o-ink)] tabular-nums">{formatPercent(rate)}</span>
                <button
                  type="button"
                  onClick={() => setEditing({ id: g.id, name: g.name, type: g.type, value: g.value })}
                  aria-label={`Edit goal ${g.name}`}
                  className="grid size-7 place-items-center rounded-[8px] text-[var(--o-ink-3)] transition-opacity hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)] focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  <PencilSimple size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <GoalDialog
          initial={editing}
          onClose={() => setEditing(null)}
          onDelete={editing.id ? () => remove(goals.find((g) => g.id === editing.id) ?? { ...editing, id: editing.id!, converted: 0, total: 0 }) : undefined}
        />
      )}
    </Panel>
  );
}

function GoalDialog({ initial, onClose, onDelete }: { initial: Editing; onClose: () => void; onDelete?: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const valid = form.name.trim().length > 0 && form.value.trim().length > 0;

  return (
    <Dialog label={initial.id ? "Edit goal" : "New goal"} title={initial.id ? "Edit goal" : "New goal"} onClose={onClose}>
      <form
        className="mt-5 grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid || pending) return;
          setError(null);
          startTransition(async () => {
            const res = await saveGoal(form);
            if ("error" in res) {
              setError(res.error);
              return;
            }
            toast(initial.id ? "Goal updated" : `Added “${form.name.trim()}”`);
            onClose();
          });
        }}
      >
        <Label text="Name">
          <input autoFocus required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Signed up" className={FIELD} />
        </Label>
        <div className="grid gap-1.5">
          <span className="text-xs font-medium text-[var(--o-ink-2)]">Converts when a visitor</span>
          <Seg<"path" | "event">
            options={[
              { value: "path", label: "Views a page" },
              { value: "event", label: "Triggers an event" },
            ]}
            value={form.type}
            onChange={(type) => setForm({ ...form, type })}
            ariaLabel="Goal type"
            className="w-fit"
          />
        </div>
        <Label
          text={form.type === "path" ? "Page path" : "Event name"}
          hint={
            form.type === "path" ? (
              <>
                End with <code className="font-mono">*</code> to match a section, like <code className="font-mono">/blog/*</code>.
              </>
            ) : (
              <>
                Sent with <code className="font-mono">mrkt.track(&quot;{form.value.trim() || "signup"}&quot;)</code>.
              </>
            )
          }
        >
          <input
            required
            maxLength={200}
            value={form.value}
            onChange={(e) => setForm({ ...form, value: e.target.value })}
            placeholder={form.type === "path" ? "/pricing" : "signup"}
            className={`${FIELD} font-mono`}
          />
        </Label>
        {error && (
          <p role="alert" className="text-xs text-[#c0362c]">
            {error}
          </p>
        )}
        <div className="mt-3 flex items-center gap-2">
          {onDelete &&
            (confirmDelete ? (
              <Button variant="quiet" size="app" className="text-[#c0362c] hover:text-[#c0362c]" onClick={onDelete}>
                <Trash />
                Delete for good
              </Button>
            ) : (
              <Button variant="quiet" size="app" onClick={() => setConfirmDelete(true)}>
                <Trash />
                Delete
              </Button>
            ))}
          <span className="ml-auto" />
          <Button variant="raised" size="app" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={!valid || pending}>
            {pending ? "Saving…" : initial.id ? "Save goal" : "Add goal"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
