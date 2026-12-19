import type { AutomationStep, AutomationTrigger, PersonStage } from "@/db/schema";
import type { AutomationStats } from "./types";

/**
 * Automation canvas model + vertical auto-layout (SITE_SPEC 7.6), after MailCheap's canvas: fixed-size
 * cards on a centered column, conditions split into Yes/No columns, an end pill closing every path.
 * Coordinates are in canvas pixels with x = 0 on the trigger's center line.
 */

/* ------------------------------------------------------------------ */
/* Canvas model ↔ stored AutomationStep[]                              */
/* ------------------------------------------------------------------ */

/** Canvas step kinds. "action" = add a tag or notify the team, "crm" = set the stage, "social" = add to an ad audience (a tag). */
export type FlowStepType = "email" | "wait" | "condition" | "action" | "crm" | "social";
export type ConditionCheck = "opened_previous" | "clicked_previous" | "has_tag" | "is_customer";

export type FlowStep = {
  id: string;
  type: FlowStepType;
  /** Email */
  subject?: string;
  preview?: string;
  body?: string;
  /** Wait */
  amount?: number;
  unit?: "minutes" | "hours" | "days";
  /** Condition */
  check?: ConditionCheck;
  /** has_tag condition, add_tag action, social audience */
  tag?: string;
  /** Action */
  action?: "add_tag" | "notify";
  message?: string;
  /** CRM */
  stage?: PersonStage;
  yes?: FlowStep[];
  no?: FlowStep[];
};

/** add_tag steps made from the "Post to social" tile keep a UI hint so they reopen as social steps. */
type StoredAddTag = Extract<AutomationStep, { type: "add_tag" }> & { ui?: "social" };

export function fromSteps(steps: AutomationStep[]): FlowStep[] {
  return steps.map((s): FlowStep => {
    switch (s.type) {
      case "email":
        return { id: s.id, type: "email", subject: s.subject, preview: s.previewText ?? "", body: s.bodyHtml };
      case "wait":
        return { id: s.id, type: "wait", amount: s.amount, unit: s.unit };
      case "condition":
        return { id: s.id, type: "condition", check: s.check, tag: s.tag, yes: fromSteps(s.yes ?? []), no: fromSteps(s.no ?? []) };
      case "add_tag":
        return (s as StoredAddTag).ui === "social" ? { id: s.id, type: "social", tag: s.tag } : { id: s.id, type: "action", action: "add_tag", tag: s.tag };
      case "notify":
        return { id: s.id, type: "action", action: "notify", message: s.message };
      case "set_stage":
        return { id: s.id, type: "crm", stage: s.stage };
    }
  });
}

export function toSteps(flow: FlowStep[]): AutomationStep[] {
  return flow.map((s): AutomationStep => {
    switch (s.type) {
      case "email":
        return { id: s.id, type: "email", subject: s.subject ?? "", previewText: s.preview ?? "", bodyHtml: s.body ?? "" };
      case "wait":
        return { id: s.id, type: "wait", amount: Math.max(1, Math.round(s.amount ?? 1)), unit: s.unit ?? "days" };
      case "condition":
        return {
          id: s.id,
          type: "condition",
          check: s.check ?? "opened_previous",
          ...(s.check === "has_tag" ? { tag: s.tag ?? "" } : {}),
          yes: toSteps(s.yes ?? []),
          no: toSteps(s.no ?? []),
        };
      case "action":
        return s.action === "notify"
          ? { id: s.id, type: "notify", message: s.message ?? "" }
          : { id: s.id, type: "add_tag", tag: s.tag?.trim() || "Engaged" };
      case "crm":
        return { id: s.id, type: "set_stage", stage: s.stage ?? "mql" };
      case "social":
        return { id: s.id, type: "add_tag", tag: s.tag?.trim() || "Retarget", ui: "social" } as StoredAddTag;
    }
  });
}

export const STAGE_NAMES: Record<PersonStage, string> = {
  lead: "Lead",
  subscriber: "Subscriber",
  mql: "MQL",
  opportunity: "Opportunity",
  customer: "Customer",
  churned: "Churned",
};

export const CHECKS: { id: ConditionCheck; label: string }[] = [
  { id: "opened_previous", label: "Opened the previous email" },
  { id: "clicked_previous", label: "Clicked a link in the previous email" },
  { id: "has_tag", label: "Have a tag" },
  { id: "is_customer", label: "Are a customer" },
];

export const SOCIAL_AUDIENCES: { tag: string; label: string }[] = [
  { tag: "Retarget", label: "Add to retargeting audience" },
  { tag: "Lookalike", label: "Add to lookalike audience" },
];

/** The title a card shows for a step. */
export function titleOf(s: FlowStep): string {
  switch (s.type) {
    case "email":
      return s.subject?.trim() || "Untitled email";
    case "wait":
      return waitLabel(s);
    case "condition":
      return s.check === "has_tag" ? `Have the tag ${s.tag?.trim() || "…"}` : (CHECKS.find((c) => c.id === s.check)?.label ?? "Opened the previous email");
    case "action":
      return s.action === "notify" ? `Notify the team${s.message?.trim() ? `: ${s.message.trim()}` : ""}` : `Add tag: ${s.tag?.trim() || "…"}`;
    case "crm":
      return `Move to stage: ${STAGE_NAMES[s.stage ?? "mql"]}`;
    case "social":
      return SOCIAL_AUDIENCES.find((a) => a.tag === s.tag)?.label ?? `Add to audience: ${s.tag ?? "…"}`;
  }
}

/** The stat line in a card's footer, from real runs and sends. */
export function statOf(s: FlowStep, stats: AutomationStats): string {
  const st = stats.steps[s.id];
  const n = (v: number) => v.toLocaleString("en-US");
  if (s.type === "email") {
    if (!st?.sent) return "Not sent yet";
    return `${Math.round(((st.opened ?? 0) / st.sent) * 100)}% opened · ${n(st.sent)} sent`;
  }
  if (!st?.reached) return "No one has reached it yet";
  if (s.type === "condition") return `${n(st.yes ?? 0)} yes · ${n(st.no ?? 0)} no`;
  return `${n(st.reached)} ${s.type === "action" && s.action === "notify" ? "notified" : "added"}`;
}

export const TRIGGER_TYPES: { id: AutomationTrigger["type"]; label: string }[] = [
  { id: "subscribed", label: "Joins the newsletter" },
  { id: "form_submitted", label: "Submits a form" },
  { id: "tag_added", label: "Is tagged" },
  { id: "stage_changed", label: "Moves to a stage" },
];

export function triggerTitle(t: AutomationTrigger): string {
  switch (t.type) {
    case "subscribed":
      return "Joins the newsletter";
    case "form_submitted":
      return t.form ? `Submits the ${t.form} form` : "Submits a form";
    case "tag_added":
      return `Is tagged ${t.tag || "…"}`;
    case "stage_changed":
      return `Moves to ${STAGE_NAMES[t.stage]}`;
  }
}

export const GAP = 56;
export const COLUMN_GAP = 40;
export const BRANCH_DROP = 32;
const BRANCH_PLUS_OFFSET = 22;

export const SIZES = {
  trigger: { w: 320, h: 116 },
  card: { w: 320, h: 116 },
  wait: { w: 200, h: 48 },
  end: { w: 120, h: 40 },
};

export type NodeKind = FlowStepType | "trigger" | "end";

export type LaidNode = {
  id: string;
  kind: NodeKind;
  step?: FlowStep;
  /** Center x, top y. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Email kicker, e.g. "Email 1 · right away". */
  kicker?: string;
  finished?: number;
};

export type Place = { key: string; list: string; index: number; x: number; y: number; canSplit: boolean };
export type Edge = { id: string; d: string };
export type BranchLabel = { id: string; text: string; x: number; y: number };

export type Layout = { nodes: LaidNode[]; edges: Edge[]; places: Place[]; labels: BranchLabel[]; minX: number; maxX: number; maxY: number };

const sizeOf = (type: FlowStepType) => (type === "wait" ? SIZES.wait : SIZES.card);

function widthOf(list: FlowStep[]): number {
  const last = list[list.length - 1];
  const split = last?.type === "condition" ? widthOf(last.yes ?? []) + COLUMN_GAP + widthOf(last.no ?? []) : 0;
  return Math.max(SIZES.end.w, split, ...list.map((s) => sizeOf(s.type).w));
}

function stepPath(sx: number, sy: number, tx: number, ty: number): string {
  if (Math.abs(tx - sx) < 0.5) return `M${sx},${sy} V${ty}`;
  const mid = sy + (ty - sy) / 2;
  const r = Math.min(16, Math.abs(tx - sx) / 2, (ty - sy) / 2);
  const dir = tx > sx ? 1 : -1;
  return `M${sx},${sy} V${mid - r} Q${sx},${mid} ${sx + dir * r},${mid} H${tx - dir * r} Q${tx},${mid} ${tx},${mid + r} V${ty}`;
}

/** `ends` = finished runs per list key ("root", "<conditionId>:yes|no"), shown on the end pills. */
export function layoutFlow(flow: FlowStep[], ends: Record<string, number> = {}): Layout {
  const nodes: LaidNode[] = [];
  const edges: Edge[] = [];
  const places: Place[] = [];
  const labels: BranchLabel[] = [];
  let emailCount = 0;
  let waited = false;

  nodes.push({ id: "trigger", kind: "trigger", x: 0, y: 0, ...SIZES.trigger });

  const connect = (
    from: { id: string; x: number; bottom: number },
    to: { id: string; x: number; y: number },
    place: { list: string; index: number; canSplit: boolean },
    branch?: string,
  ) => {
    edges.push({ id: `${from.id}-${to.id}`, d: stepPath(from.x, from.bottom, to.x, to.y) });
    const y = branch ? to.y - BRANCH_PLUS_OFFSET : (from.bottom + to.y) / 2;
    places.push({ key: `${place.list}#${place.index}`, list: place.list, index: place.index, x: to.x, y, canSplit: place.canSplit });
    if (branch) labels.push({ id: `${to.id}-label`, text: branch, x: (from.x + to.x) / 2, y: from.bottom + (to.y - from.bottom) / 2 });
  };

  const layoutList = (
    list: FlowStep[],
    listKey: string,
    x: number,
    y: number,
    from: { id: string; x: number; bottom: number },
    branch?: string,
    suffix = "",
  ) => {
    let prev = from;
    let top = y;
    let label = branch;
    for (let i = 0; i < list.length; i++) {
      const step = list[i];
      const size = sizeOf(step.type);
      let kicker: string | undefined;
      if (step.type === "email") {
        emailCount += 1;
        kicker = `Email ${emailCount}${suffix}${!waited && emailCount === 1 ? " · right away" : ""}`;
      }
      if (step.type === "wait") waited = true;
      nodes.push({ id: step.id, kind: step.type, step, x, y: top, ...size, kicker });
      connect(prev, { id: step.id, x, y: top }, { list: listKey, index: i, canSplit: false }, label);
      label = undefined;
      prev = { id: step.id, x, bottom: top + size.h };
      top += size.h + GAP;
      if (step.type === "condition") {
        const yes = step.yes ?? [];
        const no = step.no ?? [];
        const wy = widthOf(yes);
        const wn = widthOf(no);
        const left = x - (wy + COLUMN_GAP + wn) / 2;
        const before = emailCount;
        const waitedBefore = waited;
        layoutList(yes, `${step.id}:yes`, left + wy / 2, top + BRANCH_DROP, prev, "Yes", suffix);
        const afterYes = emailCount;
        emailCount = before;
        waited = waitedBefore;
        layoutList(no, `${step.id}:no`, left + wy + COLUMN_GAP + wn / 2, top + BRANCH_DROP, prev, "No", `${suffix}b`);
        emailCount = Math.max(afterYes, emailCount);
        return;
      }
    }
    const endId = `end:${listKey}`;
    nodes.push({ id: endId, kind: "end", x, y: top, ...SIZES.end, finished: ends[listKey] });
    connect(prev, { id: endId, x, y: top }, { list: listKey, index: list.length, canSplit: true }, label);
  };

  layoutList(flow, "root", 0, SIZES.trigger.h + GAP, { id: "trigger", x: 0, bottom: SIZES.trigger.h });

  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = 0;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.w / 2);
    maxX = Math.max(maxX, n.x + n.w / 2);
    maxY = Math.max(maxY, n.y + n.h);
  }
  return { nodes, edges, places, labels, minX, maxX, maxY };
}

// ---------------------------------------------------------------------------------------------
// Immutable edits on the nested flow. A list key is "root" or "<conditionId>:yes|no".

function mapList(flow: FlowStep[], key: string, fn: (list: FlowStep[]) => FlowStep[]): FlowStep[] {
  if (key === "root") return fn(flow);
  return flow.map((s) =>
    s.type === "condition"
      ? {
          ...s,
          yes: key === `${s.id}:yes` ? fn(s.yes ?? []) : mapList(s.yes ?? [], key, fn),
          no: key === `${s.id}:no` ? fn(s.no ?? []) : mapList(s.no ?? [], key, fn),
        }
      : s,
  );
}

export function insertStep(flow: FlowStep[], list: string, index: number, step: FlowStep): FlowStep[] {
  return mapList(flow, list, (l) => [...l.slice(0, index), step, ...l.slice(index)]);
}

export function removeStep(flow: FlowStep[], id: string): FlowStep[] {
  return flow
    .filter((s) => s.id !== id)
    .map((s) => (s.type === "condition" ? { ...s, yes: removeStep(s.yes ?? [], id), no: removeStep(s.no ?? [], id) } : s));
}

export function updateStep(flow: FlowStep[], id: string, patch: Partial<FlowStep>): FlowStep[] {
  return flow.map((s) => {
    if (s.id === id) return { ...s, ...patch };
    if (s.type === "condition") return { ...s, yes: updateStep(s.yes ?? [], id, patch), no: updateStep(s.no ?? [], id, patch) };
    return s;
  });
}

/** Where a step lives: its list key and index. */
export function locate(flow: FlowStep[], id: string, list = "root"): { list: string; index: number; step: FlowStep } | null {
  for (let i = 0; i < flow.length; i++) {
    const s = flow[i];
    if (s.id === id) return { list, index: i, step: s };
    if (s.type === "condition") {
      const hit = locate(s.yes ?? [], id, `${s.id}:yes`) ?? locate(s.no ?? [], id, `${s.id}:no`);
      if (hit) return hit;
    }
  }
  return null;
}

/** The end of the main path: follows Yes branches down to the last list. */
export function pathEnd(flow: FlowStep[], list = "root"): { list: string; index: number; endsWithCondition: boolean } {
  const last = flow[flow.length - 1];
  if (last?.type === "condition") return pathEnd(last.yes ?? [], `${last.id}:yes`);
  return { list, index: flow.length, endsWithCondition: false };
}

export function listAt(flow: FlowStep[], key: string): FlowStep[] {
  let out: FlowStep[] = [];
  mapList(flow, key, (l) => {
    out = l;
    return l;
  });
  return out;
}

export const NEW_STEP: Record<FlowStepType, Omit<FlowStep, "id">> = {
  email: { type: "email", subject: "", preview: "", body: "<p>Hi {{first_name}},</p><p><br></p>" },
  wait: { type: "wait", amount: 1, unit: "days" },
  condition: { type: "condition", check: "opened_previous", yes: [], no: [] },
  action: { type: "action", action: "add_tag", tag: "Engaged" },
  crm: { type: "crm", stage: "mql" },
  social: { type: "social", tag: "Retarget" },
};

export function waitLabel(step: FlowStep): string {
  const n = step.amount ?? 1;
  const unit = step.unit === "hours" ? "hour" : step.unit === "minutes" ? "minute" : "day";
  return `Wait ${n} ${unit}${n === 1 ? "" : "s"}`;
}
