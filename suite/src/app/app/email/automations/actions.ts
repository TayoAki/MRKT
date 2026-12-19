"use server";

import { eq } from "drizzle-orm";
import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db";
import { automations, PERSON_STAGES, type AutomationStep, type AutomationTrigger } from "@/db/schema";
import { logActivity } from "@/server/activity";
import { requireUser } from "@/server/auth";
import { cancelAutomationRuns } from "@/server/email/automations";

type Fail = { error: string };

const idSchema = z.string().uuid();
const stepId = z.string().min(1).max(40).regex(/^[A-Za-z0-9_-]+$/);
const tag = z.string().trim().min(1, "Tags can't be empty.").max(60);

const stepSchema: z.ZodType<unknown> = z.lazy(() =>
  z.discriminatedUnion("type", [
    z.object({ id: stepId, type: z.literal("email"), subject: z.string().max(200), previewText: z.string().max(300).optional(), bodyHtml: z.string().max(200_000) }),
    z.object({ id: stepId, type: z.literal("wait"), amount: z.number().int().min(1).max(365), unit: z.enum(["minutes", "hours", "days"]) }),
    z.object({
      id: stepId,
      type: z.literal("condition"),
      check: z.enum(["opened_previous", "clicked_previous", "has_tag", "is_customer"]),
      tag: z.string().trim().max(60).optional(),
      yes: z.array(stepSchema).max(50),
      no: z.array(stepSchema).max(50),
    }),
    z.object({ id: stepId, type: z.literal("add_tag"), tag, ui: z.literal("social").optional() }),
    z.object({ id: stepId, type: z.literal("set_stage"), stage: z.enum(PERSON_STAGES) }),
    z.object({ id: stepId, type: z.literal("notify"), message: z.string().max(300) }),
  ]),
);

const triggerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("subscribed") }),
  z.object({ type: z.literal("form_submitted"), form: z.string().trim().max(80).optional() }),
  z.object({ type: z.literal("tag_added"), tag: z.string().trim().max(60) }),
  z.object({ type: z.literal("stage_changed"), stage: z.enum(PERSON_STAGES) }),
]);

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    trigger: triggerSchema,
    steps: z.array(stepSchema).max(50),
  })
  .partial();

function walk(steps: AutomationStep[], fn: (s: AutomationStep) => void) {
  for (const s of steps) {
    fn(s);
    if (s.type === "condition") {
      walk(s.yes, fn);
      walk(s.no, fn);
    }
  }
}

/** Problems that stop an automation from running correctly (checked when it's turned on). */
function problems(trigger: AutomationTrigger, steps: AutomationStep[]): string | null {
  if (!steps.length) return "Add at least one step first.";
  if (trigger.type === "tag_added" && !trigger.tag.trim()) return "Pick the tag that starts this automation.";
  let issue: string | null = null;
  walk(steps, (s) => {
    if (issue) return;
    if (s.type === "email" && !s.subject.trim()) issue = "Every email needs a subject.";
    if (s.type === "condition" && s.check === "has_tag" && !s.tag?.trim()) issue = "Pick the tag the condition checks.";
  });
  return issue;
}

async function load(id: unknown) {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return null;
  const db = await getDb();
  const [a] = await db.select().from(automations).where(eq(automations.id, parsed.data)).limit(1);
  return a ?? null;
}

export async function createAutomationAction(): Promise<{ ok: true; id: string } | Fail> {
  const user = await requireUser();
  try {
    const db = await getDb();
    const [row] = await db
      .insert(automations)
      .values({ name: "Untitled automation", status: "off", trigger: { type: "subscribed" }, steps: [] })
      .returning({ id: automations.id });
    await logActivity({ module: "email", actor: user.name, text: "Created the automation **Untitled automation**", meta: { automationId: row.id } });
    revalidatePath("/app/email/automations");
    return { ok: true, id: row.id };
  } catch (err) {
    console.error("[automations]", err);
    return { error: "Couldn't create the automation." };
  }
}

/** Saves canvas edits (name, trigger, steps). Doesn't re-render: the canvas owns its state. */
export async function saveAutomationAction(id: unknown, patch: unknown): Promise<{ ok: true } | Fail> {
  await requireUser();
  const a = await load(id);
  if (!a) return { error: "This automation no longer exists." };
  const parsed = patchSchema.safeParse(patch);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message?.startsWith("Tags") ? parsed.error.issues[0].message : "Some step settings aren't valid." };
  const p = parsed.data as { name?: string; trigger?: AutomationTrigger; steps?: AutomationStep[] };
  if (p.steps) {
    const ids = new Set<string>();
    let dup = false;
    walk(p.steps, (s) => {
      if (ids.has(s.id)) dup = true;
      ids.add(s.id);
    });
    if (dup) return { error: "Two steps share an id. Reload the page and try again." };
  }
  try {
    const db = await getDb();
    await db.update(automations).set(p).where(eq(automations.id, a.id));
    return { ok: true };
  } catch (err) {
    console.error("[automations]", err);
    return { error: "Couldn't save the automation." };
  }
}

export async function setAutomationStatusAction(id: unknown, on: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const a = await load(id);
  if (!a) return { error: "This automation no longer exists." };
  const status = on === true ? "on" : "off";
  if (status === "on") {
    const issue = problems(a.trigger, a.steps ?? []);
    if (issue) return { error: issue };
  }
  try {
    const db = await getDb();
    await db.update(automations).set({ status }).where(eq(automations.id, a.id));
    await logActivity({ module: "email", actor: user.name, text: `Turned ${status} the automation **${a.name}**`, meta: { automationId: a.id } });
    refresh();
    return { ok: true };
  } catch (err) {
    console.error("[automations]", err);
    return { error: "Couldn't change the automation." };
  }
}

export async function deleteAutomationAction(id: unknown): Promise<{ ok: true } | Fail> {
  const user = await requireUser();
  const a = await load(id);
  if (!a) return { error: "This automation no longer exists." };
  try {
    await cancelAutomationRuns(a.id);
    const db = await getDb();
    await db.delete(automations).where(eq(automations.id, a.id));
    await logActivity({ module: "email", actor: user.name, text: `Deleted the automation **${a.name}**` });
    revalidatePath("/app/email/automations");
    return { ok: true };
  } catch (err) {
    console.error("[automations]", err);
    return { error: "Couldn't delete the automation." };
  }
}
