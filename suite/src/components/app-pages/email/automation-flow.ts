import type { FlowStep, FlowStepType } from "@/lib/mock/email";

/**
 * Automation canvas model + vertical auto-layout (SITE_SPEC 7.6), after MailCheap's canvas: fixed-size
 * cards on a centered column, conditions split into Yes/No columns, an end pill closing every path.
 * Coordinates are in canvas pixels with x = 0 on the trigger's center line.
 */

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

export function layoutFlow(flow: FlowStep[]): Layout {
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
    finished?: number,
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
        layoutList(yes, `${step.id}:yes`, left + wy / 2, top + BRANCH_DROP, prev, "Yes", step.finishedYes, suffix);
        const afterYes = emailCount;
        emailCount = before;
        waited = waitedBefore;
        layoutList(no, `${step.id}:no`, left + wy + COLUMN_GAP + wn / 2, top + BRANCH_DROP, prev, "No", step.finishedNo, `${suffix}b`);
        emailCount = Math.max(afterYes, emailCount);
        return;
      }
    }
    const endId = `end:${listKey}`;
    nodes.push({ id: endId, kind: "end", x, y: top, ...SIZES.end, finished });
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
  email: { type: "email", title: "Untitled email", stat: "Draft · not sent yet" },
  wait: { type: "wait", title: "", amount: 1, unit: "days" },
  condition: { type: "condition", title: "Clicked a link in the last email", stat: "No one has reached it yet", yes: [], no: [] },
  action: { type: "action", title: "Add tag: Engaged", stat: "No one has reached it yet" },
  crm: { type: "crm", title: "Add to CRM as Lead · Owner: Ana", stat: "No one has reached it yet" },
  social: { type: "social", title: "Add to retargeting audience", stat: "No one has reached it yet" },
};

export function waitLabel(step: FlowStep): string {
  const n = step.amount ?? 1;
  const unit = step.unit === "hours" ? "hour" : "day";
  return `Wait ${n} ${unit}${n === 1 ? "" : "s"}`;
}
