import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  automationRuns,
  automations,
  emailSends,
  people,
  PERSON_STAGES,
  type AutomationStep,
  type AutomationTrigger,
  type PersonStage,
} from "@/db/schema";
import { logActivity } from "@/server/activity";
import { cancelJobs, enqueue } from "@/server/jobs/queue";
import { STAGE_LABELS } from "./audiences";
import { sendAutomationEmail } from "./send";

/**
 * Automation engine. A run walks an automation's steps in order and records every executed step id
 * in `path` (conditions record "<id>:yes" or "<id>:no"). Because steps are found by id, editing an
 * automation never corrupts a waiting run: it resumes after the step it waited on, and finishes if
 * that step was deleted.
 *
 * Jobs: `automation.trigger {trigger, personId}` starts runs; `automation.continue {runId}` resumes
 * a run after a wait.
 */

const MAX_STEPS_PER_TICK = 100;
const UNIT_MS = { minutes: 60_000, hours: 3_600_000, days: 86_400_000 } as const;

type Located = { list: AutomationStep[]; index: number; step: AutomationStep };

function locate(steps: AutomationStep[], id: string): Located | null {
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    if (s.id === id) return { list: steps, index: i, step: s };
    if (s.type === "condition") {
      const hit = locate(s.yes ?? [], id) ?? locate(s.no ?? [], id);
      if (hit) return hit;
    }
  }
  return null;
}

/** The step to run after the last path entry; null = the run is done. */
function nextStep(steps: AutomationStep[], path: string[]): AutomationStep | null {
  if (!path.length) return steps[0] ?? null;
  const last = path[path.length - 1];
  const branch = /^(.+):(yes|no)$/.exec(last);
  if (branch) {
    const hit = locate(steps, branch[1]);
    if (!hit || hit.step.type !== "condition") return null;
    const list = branch[2] === "yes" ? hit.step.yes : hit.step.no;
    return list?.[0] ?? null;
  }
  const hit = locate(steps, last);
  if (!hit) return null; // the step we were on was deleted: finish
  return hit.list[hit.index + 1] ?? null;
}

function triggerMatches(t: AutomationTrigger, fired: AutomationTrigger): boolean {
  if (t.type !== fired.type) return false;
  switch (t.type) {
    case "subscribed":
      return true;
    case "form_submitted":
      return !t.form || (fired.type === "form_submitted" && (fired.form ?? "").toLowerCase() === t.form.toLowerCase());
    case "tag_added":
      return fired.type === "tag_added" && fired.tag.trim().toLowerCase() === t.tag.trim().toLowerCase();
    case "stage_changed":
      return fired.type === "stage_changed" && fired.stage === t.stage;
  }
}

function parseTrigger(raw: unknown): AutomationTrigger | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  switch (t.type) {
    case "subscribed":
      return { type: "subscribed" };
    case "form_submitted":
      return { type: "form_submitted", form: typeof t.form === "string" ? t.form : undefined };
    case "tag_added":
      return typeof t.tag === "string" && t.tag.trim() ? { type: "tag_added", tag: t.tag } : null;
    case "stage_changed":
      return PERSON_STAGES.includes(t.stage as PersonStage) ? { type: "stage_changed", stage: t.stage as PersonStage } : null;
    default:
      return null;
  }
}

/** Job `automation.trigger`: starts a run in every matching automation that's on. */
export async function handleTrigger(payload: Record<string, unknown>): Promise<void> {
  const fired = parseTrigger(payload.trigger);
  const personId = typeof payload.personId === "string" ? payload.personId : null;
  if (!fired || !personId) return;
  const db = await getDb();
  const [person] = await db.select({ id: people.id }).from(people).where(eq(people.id, personId)).limit(1);
  if (!person) return;
  const list = await db.select().from(automations).where(eq(automations.status, "on"));
  for (const a of list) {
    if (!triggerMatches(a.trigger, fired)) continue;
    const [active] = await db
      .select({ id: automationRuns.id })
      .from(automationRuns)
      .where(and(eq(automationRuns.automationId, a.id), eq(automationRuns.personId, personId), inArray(automationRuns.status, ["active", "waiting"])))
      .limit(1);
    if (active) continue;
    const [run] = await db.insert(automationRuns).values({ automationId: a.id, personId, path: [], status: "active" }).returning({ id: automationRuns.id });
    await advance(run.id);
  }
}

/** Job `automation.continue`: resumes a waiting run. */
export async function handleContinue(payload: Record<string, unknown>): Promise<void> {
  const runId = typeof payload.runId === "string" ? payload.runId : null;
  if (!runId) return;
  const db = await getDb();
  const resumed = await db
    .update(automationRuns)
    .set({ status: "active" })
    .where(and(eq(automationRuns.id, runId), eq(automationRuns.status, "waiting")))
    .returning({ id: automationRuns.id });
  if (resumed.length) await advance(runId);
}

async function personOf(personId: string) {
  const db = await getDb();
  const [p] = await db.select().from(people).where(eq(people.id, personId)).limit(1);
  return p ?? null;
}

function fullName(p: { firstName: string; lastName: string; email: string }): string {
  return `${p.firstName} ${p.lastName}`.trim() || p.email;
}

/** Executes steps until the run waits, finishes, exits or fails. */
export async function advance(runId: string): Promise<void> {
  const db = await getDb();
  const [run] = await db.select().from(automationRuns).where(eq(automationRuns.id, runId)).limit(1);
  if (!run || run.status !== "active") return;
  const [automation] = await db.select().from(automations).where(eq(automations.id, run.automationId)).limit(1);
  if (!automation) return;
  const path = [...(run.path ?? [])];
  let lastSendId = run.lastSendId;
  const save = (patch: Partial<typeof automationRuns.$inferInsert>) =>
    db.update(automationRuns).set({ path, lastSendId, ...patch }).where(eq(automationRuns.id, runId));

  try {
    for (let guard = 0; guard < MAX_STEPS_PER_TICK; guard++) {
      const step = nextStep(automation.steps ?? [], path);
      if (!step) {
        await save({ status: "finished" });
        return;
      }
      const person = await personOf(run.personId);
      if (!person) {
        await save({ status: "exited" });
        return;
      }
      switch (step.type) {
        case "email": {
          if (!step.subject.trim()) {
            // An email still being written (no subject yet) is skipped rather than sent half-done.
            path.push(step.id);
            await save({});
            break;
          }
          if (!person.subscribed) {
            // Never email someone who unsubscribed: they leave the automation.
            path.push(step.id);
            await save({ status: "exited" });
            return;
          }
          const sent = await sendAutomationEmail({
            automationId: automation.id,
            stepId: step.id,
            personId: person.id,
            subject: step.subject,
            previewText: step.previewText,
            bodyHtml: step.bodyHtml,
          });
          if (sent) lastSendId = sent.sendId;
          if (sent && !sent.ok) throw new Error(`Email "${step.subject}" failed: ${sent.error ?? "unknown error"}`);
          path.push(step.id);
          await save({});
          break;
        }
        case "wait": {
          const amount = Math.max(1, Math.min(365, Math.round(step.amount || 1)));
          const ms = amount * (UNIT_MS[step.unit] ?? UNIT_MS.days);
          path.push(step.id);
          await save({ status: "waiting" });
          await enqueue("automation.continue", { runId }, { runAt: new Date(Date.now() + ms), dedupeKey: `run:${runId}` });
          return;
        }
        case "condition": {
          let yes = false;
          if (step.check === "opened_previous" || step.check === "clicked_previous") {
            if (lastSendId) {
              const [send] = await db
                .select({ openedAt: emailSends.openedAt, clickedAt: emailSends.clickedAt })
                .from(emailSends)
                .where(eq(emailSends.id, lastSendId))
                .limit(1);
              yes = step.check === "opened_previous" ? Boolean(send?.openedAt) : Boolean(send?.clickedAt);
            }
          } else if (step.check === "has_tag") {
            const t = (step.tag ?? "").trim().toLowerCase();
            yes = Boolean(t) && (person.tags ?? []).some((x) => x.toLowerCase() === t);
          } else if (step.check === "is_customer") {
            yes = person.stage === "customer";
          }
          path.push(`${step.id}:${yes ? "yes" : "no"}`);
          await save({});
          break;
        }
        case "add_tag": {
          const tag = step.tag.trim();
          const tags = person.tags ?? [];
          if (tag && !tags.some((x) => x.toLowerCase() === tag.toLowerCase())) {
            await db.update(people).set({ tags: [...tags, tag] }).where(eq(people.id, person.id));
            await enqueue("automation.trigger", { trigger: { type: "tag_added", tag }, personId: person.id });
          }
          path.push(step.id);
          await save({});
          break;
        }
        case "set_stage": {
          if (PERSON_STAGES.includes(step.stage) && person.stage !== step.stage) {
            await db.update(people).set({ stage: step.stage }).where(eq(people.id, person.id));
            await logActivity({
              module: "crm",
              personId: person.id,
              actor: automation.name,
              text: `Moved **${fullName(person)}** to **${STAGE_LABELS[step.stage]}** in the **${automation.name}** automation`,
              meta: { automationId: automation.id, stage: step.stage },
            });
            await enqueue("automation.trigger", { trigger: { type: "stage_changed", stage: step.stage }, personId: person.id });
          }
          path.push(step.id);
          await save({});
          break;
        }
        case "notify": {
          await logActivity({
            module: "email",
            actor: automation.name,
            text: `${step.message?.trim() || "Automation update"} · **${fullName(person)}** in **${automation.name}**`,
            meta: { automationId: automation.id, personId: person.id, kind: "notify" },
          });
          path.push(step.id);
          await save({});
          break;
        }
        default: {
          path.push((step as AutomationStep).id);
          await save({});
        }
      }
    }
    // Too many steps in one go (a loop through edits): pause and resume on the next tick.
    await save({ status: "waiting" });
    await enqueue("automation.continue", { runId }, { runAt: new Date(Date.now() + 60_000), dedupeKey: `run:${runId}` });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await save({ status: "failed" });
    console.error(`[automations] run ${runId} failed: ${message}`);
    await logActivity({
      module: "email",
      personId: run.personId,
      actor: automation.name,
      text: `**${automation.name}** stopped with an error: ${message.slice(0, 200)}`,
      meta: { automationId: automation.id, runId, error: message },
    });
  }
}

/** Cancels waits for every run of an automation (used when it's deleted). */
export async function cancelAutomationRuns(automationId: string): Promise<void> {
  const db = await getDb();
  const runs = await db
    .select({ id: automationRuns.id })
    .from(automationRuns)
    .where(and(eq(automationRuns.automationId, automationId), eq(automationRuns.status, "waiting")));
  for (const r of runs) await cancelJobs(`run:${r.id}`);
}
