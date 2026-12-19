"use client";

import {
  AddressBook,
  ArrowsSplit,
  CaretDown,
  CaretLeft,
  Check,
  Clock,
  DotsThree,
  EnvelopeSimple,
  Flag,
  FlowArrow,
  Lightning,
  Plus,
  ShareNetwork,
  Trash,
  UserPlus,
  UsersThree,
  X,
  type Icon,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ChangeEvent,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { AutomationTrigger, PersonStage } from "@/db/schema";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { MODULES, type ModuleId } from "@/lib/modules";
import { EmptyState, Panel } from "@/components/app/Panel";
import { useToast } from "@/components/app/Toast";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/parts";
import {
  createAutomationAction,
  deleteAutomationAction,
  saveAutomationAction,
  setAutomationStatusAction,
} from "@/app/app/email/automations/actions";
import {
  CHECKS,
  fromSteps,
  insertStep,
  layoutFlow,
  listAt,
  locate,
  NEW_STEP,
  pathEnd,
  removeStep,
  SOCIAL_AUDIENCES,
  STAGE_NAMES,
  statOf,
  titleOf,
  toSteps,
  TRIGGER_TYPES,
  triggerTitle,
  updateStep,
  waitLabel,
  type ConditionCheck,
  type FlowStep,
  type FlowStepType,
  type LaidNode,
  type Place,
} from "./automation-flow";
import { EMAIL_PROSE } from "./composer-content";
import { ConfirmDialog } from "./Dialog";
import type { AutomationsData, AutomationStats } from "./types";
import { useDismiss, useResetOnHide } from "./useDismiss";

type Look = { label: string; description: string; icon: Icon; module?: ModuleId; kicker: string };

const LOOKS: Record<FlowStepType, Look> = {
  email: { label: "Email", description: "Send an email", icon: EnvelopeSimple, module: "email", kicker: "Email" },
  wait: { label: "Wait", description: "Pause for a while", icon: Clock, kicker: "Wait" },
  condition: { label: "Condition", description: "Split the path in two", icon: ArrowsSplit, kicker: "If they" },
  action: { label: "Action", description: "Tag the contact or notify the team", icon: Lightning, kicker: "Then" },
  crm: { label: "Add to CRM", description: "Move them to a CRM stage", icon: AddressBook, module: "crm", kicker: "Then" },
  social: { label: "Post to social", description: "Add to an ad audience", icon: ShareNetwork, module: "social", kicker: "Then" },
};
const TRIGGER_LOOK: Look = { label: "Trigger", description: "", icon: UserPlus, module: "crm", kicker: "When someone" };
const PALETTE: FlowStepType[] = ["email", "wait", "condition", "action", "crm", "social"];

const DROP_RADIUS = 90;

const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 10);

type Patch = { name?: string; trigger?: AutomationTrigger; steps?: ReturnType<typeof toSteps> };

/**
 * Automation canvas (SITE_SPEC 7.6), after MailCheap: dot background, a palette to drag or click steps
 * from, a vertical flow of fixed-size cards with wait pills, Yes/No branches, `+` inserts and end pills,
 * and a settings panel for the selected step. Esc deselects.
 */
export function AutomationCanvas({ data }: { data: AutomationsData }) {
  if (!data.current) return <NoAutomations />;
  return <Canvas data={data} current={data.current} />;
}

function NoAutomations() {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const create = () =>
    start(async () => {
      const res = await createAutomationAction();
      if ("error" in res) return toast(res.error);
      router.push(`/app/email/automations?id=${res.id}`);
    });
  return (
    <div className="px-6 pb-8">
      <header className="flex h-16 items-center gap-3">
        <Link href="/app/email" aria-label="Back to campaigns" className="grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]">
          <CaretLeft size={16} weight="bold" />
        </Link>
        <h1 className="text-lg font-semibold tracking-[-0.01em]">Automations</h1>
      </header>
      <Panel className="mx-auto max-w-2xl">
        <EmptyState
          icon={<FlowArrow />}
          title="No automations yet"
          action={
            <Button variant="ink" size="app" onClick={create} disabled={pending}>
              <Plus weight="bold" />
              New automation
            </Button>
          }
        >
          Send a welcome series when someone subscribes, or follow up when they’re tagged or change stage.
        </EmptyState>
      </Panel>
    </div>
  );
}

function Canvas({ data, current }: { data: AutomationsData; current: NonNullable<AutomationsData["current"]> }) {
  const { toast } = useToast();
  const router = useRouter();
  const stats = data.stats;
  const [name, setName] = useState(current.name);
  const [on, setOn] = useState(current.status === "on");
  const [flow, setFlow] = useState<FlowStep[]>(() => fromSteps(current.steps));
  const [trigger, setTrigger] = useState<AutomationTrigger>(current.trigger);
  const [selected, setSelected] = useState<string | null>(null);
  const [inserting, setInserting] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ type: FlowStepType; x: number; y: number; over: string | null } | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, start] = useTransition();
  const scrollRef = useRef<HTMLDivElement>(null);
  const suppressClick = useRef(false);
  const pendingPatch = useRef<Patch>({});
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedSteps = useRef(JSON.stringify(toSteps(fromSteps(current.steps))));

  const flush = useCallback(async () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const patch = pendingPatch.current;
    if (!Object.keys(patch).length) return true;
    pendingPatch.current = {};
    const res = await saveAutomationAction(current.id, patch);
    if ("error" in res) {
      setSaveState("error");
      toast(res.error);
      return false;
    }
    setSaveState(Object.keys(pendingPatch.current).length ? "saving" : "saved");
    return true;
  }, [current.id, toast]);

  const persist = useCallback(
    (patch: Patch, delay = 600) => {
      Object.assign(pendingPatch.current, patch);
      setSaveState("saving");
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void flush(), delay);
    },
    [flush],
  );

  // Every flow edit (insert, move, delete, settings) is saved.
  useEffect(() => {
    const steps = toSteps(flow);
    const json = JSON.stringify(steps);
    if (json === savedSteps.current) return;
    savedSteps.current = json;
    persist({ steps });
  }, [flow, persist]);

  // Save what's pending when leaving the page.
  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (Object.keys(pendingPatch.current).length) void saveAutomationAction(current.id, pendingPatch.current);
    },
    [current.id],
  );

  const layout = useMemo(() => layoutFlow(flow, stats.ends), [flow, stats.ends]);

  useResetOnHide(() => {
    setSelected(null);
    setInserting(null);
    setDrag(null);
  });

  // Phones: the palette becomes a row above the path.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Start with the path centered when it is wider than the screen. Uses the content box's width, not
  // scrollWidth, which overshoots while the flow layer's margin transitions.
  useEffect(() => {
    const el = scrollRef.current;
    const content = el?.firstElementChild as HTMLElement | null;
    if (el && content) el.scrollLeft = Math.max(0, (content.offsetWidth - el.clientWidth) / 2);
  }, [narrow]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (inserting) setInserting(null);
      else if (selected) {
        (document.activeElement as HTMLElement | null)?.blur?.();
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inserting, selected]);

  const select = useCallback((id: string | null) => {
    setInserting(null);
    setSelected((cur) => (cur === id ? null : id));
    if (!id) return;
    window.setTimeout(() => {
      scrollRef.current?.querySelector(`[data-node="${id}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    }, 320);
  }, []);

  function insertAt(list: string, index: number, type: FlowStepType) {
    const id = newId();
    const base = NEW_STEP[type];
    const step: FlowStep = { ...base, id, yes: base.yes ? [] : undefined, no: base.no ? [] : undefined };
    setFlow((f) => insertStep(f, list, index, step));
    setInserting(null);
    setSelected(id);
    window.setTimeout(() => {
      scrollRef.current?.querySelector(`[data-node="${id}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
    }, 340);
  }

  /** Palette click: after the selected step, else at the end of the main path. */
  function addFromPalette(type: FlowStepType) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    let target: { list: string; index: number } | null = null;
    if (selected === "trigger") target = { list: "root", index: 0 };
    else if (selected) {
      const loc = locate(flow, selected);
      if (loc) target = loc.step.type === "condition" ? { list: `${loc.step.id}:yes`, index: 0 } : { list: loc.list, index: loc.index + 1 };
    }
    if (!target) target = pathEnd(flow);
    if (type === "condition" && target.index !== listAt(flow, target.list).length) {
      toast("Add a condition at the end of a path");
      return;
    }
    insertAt(target.list, target.index, type);
  }

  function nearestPlace(x: number, y: number, type: FlowStepType): string | null {
    const root = scrollRef.current;
    if (!root) return null;
    let best: { key: string; d: number } | null = null;
    root.querySelectorAll<HTMLElement>("[data-place]").forEach((el) => {
      if (type === "condition" && el.dataset.split !== "true") return;
      const r = el.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      if (d < DROP_RADIUS && (!best || d < best.d)) best = { key: el.dataset.place!, d };
    });
    return (best as { key: string; d: number } | null)?.key ?? null;
  }

  function onPaletteDown(e: ReactPointerEvent, type: FlowStepType) {
    if (e.button !== 0) return;
    const sx = e.clientX;
    const sy = e.clientY;
    let dragging = false;
    const move = (ev: PointerEvent) => {
      if (!dragging && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return;
      dragging = true;
      setDrag({ type, x: ev.clientX, y: ev.clientY, over: nearestPlace(ev.clientX, ev.clientY, type) });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (!dragging) return;
      suppressClick.current = true;
      window.setTimeout(() => (suppressClick.current = false), 0);
      const over = nearestPlace(ev.clientX, ev.clientY, type);
      setDrag(null);
      const place = layout.places.find((p) => p.key === over);
      if (place) insertAt(place.list, place.index, type);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function patch(id: string, p: Partial<FlowStep>) {
    setFlow((f) => updateStep(f, id, p));
  }

  function removeOne(id: string) {
    setFlow((f) => removeStep(f, id));
    setSelected(null);
    toast("Step removed");
  }

  function toggle() {
    start(async () => {
      if (!(await flush())) return;
      const next = !on;
      setOn(next);
      const res = await setAutomationStatusAction(current.id, next);
      if ("error" in res) {
        setOn(!next);
        toast(res.error);
        return;
      }
      toast(next ? "Automation turned on" : "Automation turned off");
    });
  }

  function createNew() {
    start(async () => {
      await flush();
      const res = await createAutomationAction();
      if ("error" in res) return toast(res.error);
      router.push(`/app/email/automations?id=${res.id}`);
    });
  }

  function remove() {
    start(async () => {
      pendingPatch.current = {};
      const res = await deleteAutomationAction(current.id);
      setConfirmDelete(false);
      if ("error" in res) return toast(res.error);
      toast("Automation deleted");
      router.push("/app/email/automations");
    });
  }

  const padT = narrow ? 92 : 40;
  const padL = narrow ? 24 : 264;
  const padR = narrow ? 24 : selected ? 380 : 40;
  const flowW = layout.maxX - layout.minX;
  const originX = -layout.minX;
  const totalW = flowW + padL + padR;
  const totalH = layout.maxY + padT + 96;
  const selectedNode = selected ? layout.nodes.find((n) => n.id === selected) : undefined;

  return (
    <div className="flex flex-col">
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-[var(--o-line)] px-3 md:gap-3 md:px-6">
        <Link
          href="/app/email"
          aria-label="Back to campaigns"
          className="grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-2)] transition-colors hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
        >
          <CaretLeft size={16} weight="bold" />
        </Link>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (e.target.value.trim()) persist({ name: e.target.value.trim() });
          }}
          onBlur={() => {
            if (!name.trim()) {
              setName("Untitled automation");
              persist({ name: "Untitled automation" }, 0);
            }
          }}
          aria-label="Automation name"
          spellCheck={false}
          maxLength={120}
          className="max-w-[40vw] min-w-[4ch] truncate rounded-md bg-transparent px-1 text-lg font-semibold tracking-[-0.01em] text-[var(--o-ink)] outline-none [field-sizing:content] hover:bg-[var(--o-hover)] focus:bg-white focus:shadow-[inset_0_0_0_1px_var(--o-line-2)]"
        />
        <Switcher list={data.list} currentId={current.id} onNew={createNew} pending={pending} />
        <StatusBadge tone={on ? "good" : "neutral"} pulse={on}>
          {on ? "On" : "Off"}
        </StatusBadge>
        <span aria-live="polite" className={cn("hidden text-xs lg:block", saveState === "error" ? "text-[var(--o-warn)]" : "text-[var(--o-ink-3)]")}>
          {saveState === "saving" ? "Saving…" : saveState === "error" ? "Not saved" : "Saved"}
        </span>
        <div className="ml-auto flex items-center gap-1.5 md:gap-2">
          <Button variant="quiet" size="app" href="/app/crm" className="max-sm:hidden" title="People in this automation right now">
            <UsersThree />
            People
            <span className="font-normal text-[var(--o-ink-3)] tabular-nums">{formatNumber(stats.inFlow)}</span>
          </Button>
          <Button variant={on ? "raised" : "ink"} size="app" onClick={toggle} disabled={pending}>
            {on ? "Turn off" : "Turn on"}
          </Button>
          <MoreMenu onNew={createNew} onDelete={() => setConfirmDelete(true)} />
        </div>
      </header>

      <div className="relative h-[calc(100dvh-4rem-3rem)] overflow-hidden bg-[color-mix(in_oklab,var(--o-canvas),#000_2%)] md:h-[calc(100dvh-4rem-16px)]">
        <div
          ref={scrollRef}
          className="bg-canvas-dots absolute inset-0 isolate overflow-auto [overflow-anchor:none] [background-attachment:local]"
          style={{ scrollPaddingRight: padR, scrollPaddingLeft: padL, scrollPaddingTop: padT }}
          onClick={() => {
            setSelected(null);
            setInserting(null);
          }}
        >
          <div className="relative min-w-full" style={{ width: totalW, height: totalH }}>
            <div
              className="absolute left-1/2 transition-[margin] duration-300 ease-[cubic-bezier(.22,1,.36,1)]"
              style={{ top: padT, width: flowW, height: layout.maxY, marginLeft: -flowW / 2 + (padL - padR) / 2 }}
            >
              <svg aria-hidden width={flowW} height={layout.maxY} className="absolute inset-0 overflow-visible">
                <g transform={`translate(${originX},0)`} fill="none" stroke="rgba(14,19,24,.2)" strokeWidth={1.5}>
                  {layout.edges.map((e) => (
                    <path key={e.id} d={e.d} />
                  ))}
                </g>
              </svg>

              {layout.labels.map((l) => (
                <span
                  key={l.id}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[var(--o-ink-3)] shadow-border"
                  style={{ left: originX + l.x, top: l.y }}
                >
                  {l.text}
                </span>
              ))}

              {layout.nodes.map((n) => (
                <FlowNode
                  key={n.id}
                  node={n}
                  left={originX + n.x - n.w / 2}
                  trigger={triggerTitle(trigger)}
                  stats={stats}
                  selected={selected === n.id}
                  onSelect={() => select(n.id)}
                />
              ))}

              {layout.places.map((p) => (
                <InsertButton
                  key={p.key}
                  place={p}
                  left={originX + p.x}
                  open={inserting === p.key}
                  highlighted={drag?.over === p.key}
                  dragging={drag !== null}
                  disabled={drag?.type === "condition" && !p.canSplit}
                  onToggle={() => setInserting((cur) => (cur === p.key ? null : p.key))}
                  onPick={(type) => insertAt(p.list, p.index, type)}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="absolute top-3 left-3 flex flex-row gap-1 rounded-2xl bg-white/95 p-1.5 shadow-[var(--sh-o-menu)] backdrop-blur-sm md:top-4 md:left-4 md:w-56 md:flex-col md:gap-0.5 md:p-2">
          <p className="hidden px-2 pt-1 pb-1.5 text-xs text-[var(--o-ink-3)] md:block">Drag onto the path, or click</p>
          {PALETTE.map((type) => {
            const look = LOOKS[type];
            return (
              <button
                key={type}
                type="button"
                aria-label={`Add ${look.label.toLowerCase()}`}
                title={look.description}
                onPointerDown={(e) => onPaletteDown(e, type)}
                onClick={() => addFromPalette(type)}
                className="group flex cursor-grab touch-none items-center gap-2 rounded-lg px-1 py-1 text-left transition-[background-color,scale] duration-150 select-none hover:bg-[var(--o-hover)] active:scale-[0.97] active:cursor-grabbing md:px-2 md:py-1.5"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[var(--o-fill)] text-[var(--o-ink)] transition-transform duration-200 group-hover:-rotate-6">
                  <look.icon size={15} />
                </span>
                <span className="hidden text-[13px] font-medium text-[var(--o-ink)] md:block">{look.label}</span>
              </button>
            );
          })}
        </div>

        {selectedNode && (
          <StepPanel
            key={selectedNode.id}
            node={selectedNode}
            trigger={trigger}
            onTrigger={(t) => {
              setTrigger(t);
              persist({ trigger: t });
            }}
            stats={stats}
            tags={data.tags}
            onPatch={(p) => selectedNode.step && patch(selectedNode.step.id, p)}
            onRemove={() => selectedNode.step && removeOne(selectedNode.step.id)}
            onClose={() => setSelected(null)}
          />
        )}
      </div>

      {drag && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 flex -rotate-3 items-center gap-2.5 rounded-xl bg-white py-2 pr-4 pl-2 shadow-float"
          style={{ left: drag.x + 14, top: drag.y + 10 }}
        >
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--o-fill)]">
            {(() => {
              const G = LOOKS[drag.type].icon;
              return <G size={16} />;
            })()}
          </span>
          <span className="text-[13px] font-medium">{LOOKS[drag.type].label}</span>
        </div>
      )}

      {confirmDelete && (
        <ConfirmDialog title="Delete this automation?" confirmLabel="Delete" danger pending={pending} onConfirm={remove} onClose={() => setConfirmDelete(false)}>
          “{name}” and its history are deleted. {stats.inFlow > 0 ? `${formatNumber(stats.inFlow)} people in it now stop getting its emails.` : ""}
        </ConfirmDialog>
      )}
    </div>
  );
}

/** Name-side switcher: every automation, plus "New automation". */
function Switcher({ list, currentId, onNew, pending }: { list: AutomationsData["list"]; currentId: string; onNew: () => void; pending: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, [ref], close);
  return (
    <div ref={ref} className="relative -ml-1">
      <button
        type="button"
        aria-label="Switch automation"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn("grid size-7 place-items-center rounded-md text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]", open && "bg-[var(--o-hover)]")}
      >
        <CaretDown size={14} weight="bold" />
      </button>
      {open && (
        <div role="menu" className="absolute top-full left-0 z-30 mt-1 w-64 animate-pop rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]">
          <p className="px-2 pt-1 pb-1 text-xs text-[var(--o-ink-3)]">Automations</p>
          {list.map((a) => (
            <Link
              key={a.id}
              href={`/app/email/automations?id=${a.id}`}
              role="menuitem"
              onClick={close}
              className="flex h-8 items-center gap-2 rounded-[7px] px-2 text-[13px] text-[var(--o-ink)] hover:bg-[var(--o-hover)]"
            >
              <span className={cn("size-1.5 shrink-0 rounded-full", a.status === "on" ? "bg-[#00bb7f]" : "bg-[#9f9fa9]")} />
              <span className="min-w-0 flex-1 truncate">{a.name}</span>
              {a.id === currentId && <Check size={13} className="text-[var(--o-ink-3)]" />}
            </Link>
          ))}
          <div className="my-1 h-px bg-[var(--o-line)]" />
          <button
            type="button"
            role="menuitem"
            disabled={pending}
            onClick={() => {
              close();
              onNew();
            }}
            className="flex h-8 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] text-[var(--o-ink)] hover:bg-[var(--o-hover)] disabled:opacity-50"
          >
            <Plus size={14} />
            New automation
          </button>
        </div>
      )}
    </div>
  );
}

function MoreMenu({ onNew, onDelete }: { onNew: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, [ref], close);
  const items = [
    { label: "New automation", icon: Plus, run: onNew },
    { label: "Delete automation", icon: Trash, run: onDelete, danger: true },
  ];
  return (
    <div ref={ref} className="relative">
      <Button variant="quiet" size="icon" aria-label="More actions" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <DotsThree size={18} weight="bold" />
      </Button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-30 mt-1 w-48 animate-pop rounded-[12px] bg-[var(--o-float-face)] p-1 shadow-[var(--sh-o-menu)] backdrop-blur-[24px] [--gap:0ms]">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                it.run();
              }}
              className={cn("flex h-8 w-full items-center gap-2 rounded-[7px] px-2 text-left text-[13px] hover:bg-[var(--o-hover)]", it.danger ? "text-[var(--o-bad)]" : "text-[var(--o-ink)]")}
            >
              <it.icon size={15} />
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function IconSquare({ look, size = 36 }: { look: Look; size?: number }) {
  const m = look.module ? MODULES[look.module] : null;
  return (
    <span
      className="grid shrink-0 place-items-center rounded-xl"
      style={{ width: size, height: size, background: m ? m.tint : "var(--o-fill)", color: m ? m.ink : "var(--o-ink)" }}
    >
      <look.icon size={size / 2} />
    </span>
  );
}

function FlowNode({
  node,
  left,
  trigger,
  stats,
  selected,
  onSelect,
}: {
  node: LaidNode;
  left: number;
  trigger: string;
  stats: AutomationStats;
  selected: boolean;
  onSelect: () => void;
}) {
  const style: CSSProperties = { left, top: node.y, width: node.w, height: node.h };
  const ring = selected && "ring-2 ring-[#171717] ring-offset-2 ring-offset-[#eef1f4]";

  if (node.kind === "end") {
    return (
      <div
        className="absolute flex items-center justify-center gap-1.5 rounded-full bg-[var(--o-fill)] text-[13px] text-[var(--o-ink-3)]"
        style={style}
        onClick={(e) => e.stopPropagation()}
      >
        <Flag size={14} />
        {node.finished ? (
          <span className="tabular-nums">Finished {formatNumber(node.finished)}</span>
        ) : (
          "End"
        )}
      </div>
    );
  }

  if (node.kind === "wait" && node.step) {
    return (
      <button
        type="button"
        data-node={node.id}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={cn(
          "absolute flex items-center justify-center gap-2 rounded-full bg-white text-[13px] font-medium shadow-border transition-[box-shadow] duration-150 outline-none hover:shadow-border-hover focus-visible:ring-2 focus-visible:ring-[var(--o-accent)]",
          ring,
        )}
        style={style}
      >
        <Clock size={16} className="text-[var(--o-ink-3)]" />
        {waitLabel(node.step)}
      </button>
    );
  }

  const isTrigger = node.kind === "trigger";
  const look = isTrigger ? TRIGGER_LOOK : LOOKS[node.kind as FlowStepType];
  const kicker = isTrigger ? look.kicker : node.kind === "email" ? node.kicker : look.kicker;
  const title = isTrigger ? trigger : node.step ? titleOf(node.step) : "";

  return (
    <button
      type="button"
      data-node={node.id}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={cn(
        "absolute flex flex-col overflow-hidden rounded-2xl bg-white text-left shadow-border transition-[box-shadow] duration-150 outline-none hover:shadow-border-hover focus-visible:ring-2 focus-visible:ring-[var(--o-accent)]",
        ring,
      )}
      style={style}
    >
      <span className="flex min-h-0 w-full flex-1 items-center gap-3 px-4">
        <IconSquare look={look} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-xs text-[var(--o-ink-3)]">{kicker}</span>
          <span className={cn("truncate font-medium text-[var(--o-ink)]", !title && "text-[var(--o-ink-3)]")}>{title || "Untitled"}</span>
        </span>
      </span>
      <span className="flex h-9 w-full shrink-0 items-center gap-2 border-t border-[var(--o-line)] px-4 text-xs text-[var(--o-ink-3)] tabular-nums">
        {isTrigger ? (
          <>
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#00bb7f] opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-[#00bb7f]" />
            </span>
            {formatNumber(stats.entered)} entered
          </>
        ) : (
          node.step && statOf(node.step, stats)
        )}
      </span>
    </button>
  );
}

function InsertButton({
  place,
  left,
  open,
  highlighted,
  dragging,
  disabled,
  onToggle,
  onPick,
}: {
  place: Place;
  left: number;
  open: boolean;
  highlighted: boolean;
  dragging: boolean;
  disabled: boolean;
  onToggle: () => void;
  onPick: (type: FlowStepType) => void;
}) {
  const types = PALETTE.filter((t) => t !== "condition" || place.canSplit);
  return (
    <div
      className={cn("absolute z-[1] -translate-x-1/2 -translate-y-1/2", open && "z-20", disabled && "opacity-30")}
      style={{ left, top: place.y }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        data-place={place.key}
        data-split={place.canSplit}
        aria-label="Add a step here"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "grid size-7 place-items-center rounded-full bg-white text-[var(--o-ink-3)] shadow-border transition-[color,scale,background-color] duration-150 hover:scale-110 hover:bg-[#171717] hover:text-white focus-visible:scale-110 focus-visible:ring-3 focus-visible:ring-[var(--o-accent)]/30 focus-visible:outline-none active:scale-95",
          (open || highlighted) && "scale-110 bg-[#171717] text-white",
          highlighted && "scale-125 ring-4 ring-[#171717]/15",
          dragging && !highlighted && "ring-2 ring-[#171717]/10",
        )}
      >
        <Plus size={14} weight="bold" className={cn("transition-transform duration-200", open && "rotate-45")} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-1/2 left-[calc(100%+10px)] w-60 -translate-y-1/2 animate-pop rounded-xl bg-white p-1.5 shadow-[var(--sh-o-menu)] [--gap:0ms]"
        >
          {types.map((t) => {
            const look = LOOKS[t];
            return (
              <button
                key={t}
                type="button"
                role="menuitem"
                onClick={() => onPick(t)}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-[var(--o-hover)] focus-visible:bg-[var(--o-hover)] focus-visible:outline-none"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--o-fill)] text-[var(--o-ink)]">
                  <look.icon size={16} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="text-[13px] font-medium">{look.label}</span>
                  <span className="truncate text-xs text-[var(--o-ink-3)]">{look.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const FIELD =
  "h-8 w-full rounded-[9px] bg-[var(--o-field)] px-2.5 text-[13px] text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none transition-shadow focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">{label}</span>
      {children}
    </label>
  );
}

function Select<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <span className="relative block">
      <select
        aria-label={label}
        value={value}
        onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as T)}
        className={cn(FIELD, "cursor-pointer appearance-none pr-8")}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <CaretDown size={13} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--o-ink-3)]" />
    </span>
  );
}

const STAGE_OPTIONS = (Object.keys(STAGE_NAMES) as PersonStage[]).map((s) => ({ value: s, label: STAGE_NAMES[s] }));

/** Tag input with the workspace's tags as suggestions. */
function TagInput({ value, tags, onChange, placeholder = "Tag name" }: { value: string; tags: string[]; onChange: (v: string) => void; placeholder?: string }) {
  const listId = `tags-${useId().replace(/:/g, "")}`;
  return (
    <>
      <input className={FIELD} value={value} list={listId} maxLength={60} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <datalist id={listId}>
        {tags.map((t) => (
          <option key={t} value={t} />
        ))}
      </datalist>
    </>
  );
}

/** A small body editor for automation emails: paragraphs, links pasted as text, merge tags typed as {{first_name}}. */
function MiniEditor({ initial, onChange }: { initial: string; onChange: (html: string) => void }) {
  const [html] = useState(initial);
  return (
    <div
      role="textbox"
      aria-multiline="true"
      aria-label="Email body"
      contentEditable
      suppressContentEditableWarning
      onFocus={() => document.execCommand("defaultParagraphSeparator", false, "p")}
      onInput={(e) => onChange((e.currentTarget as HTMLDivElement).innerHTML)}
      className={cn(
        "min-h-40 rounded-[9px] bg-[var(--o-field)] px-3 py-1 text-[13px] leading-5 text-[var(--o-ink)] shadow-[inset_0_0_0_1px_var(--o-line-2)] outline-none focus:shadow-[inset_0_0_0_1px_var(--o-accent),0_0_0_3px_var(--o-accent-tint)]",
        EMAIL_PROSE,
        "[&_p]:my-2 [&_[data-merge]]:text-[12px]",
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function StepPanel({
  node,
  trigger,
  onTrigger,
  stats,
  tags,
  onPatch,
  onRemove,
  onClose,
}: {
  node: LaidNode;
  trigger: AutomationTrigger;
  onTrigger: (t: AutomationTrigger) => void;
  stats: AutomationStats;
  tags: string[];
  onPatch: (p: Partial<FlowStep>) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const step = node.step;
  const isTrigger = node.kind === "trigger";
  const look = isTrigger ? TRIGGER_LOOK : LOOKS[node.kind as FlowStepType];
  const kicker = isTrigger ? "Trigger" : node.kind === "email" ? node.kicker : look.label;
  const title = isTrigger ? triggerTitle(trigger) : step ? titleOf(step) : "Untitled";
  const st = step ? stats.steps[step.id] : undefined;
  const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

  return (
    <aside
      aria-label="Step settings"
      onClick={(e) => e.stopPropagation()}
      className="absolute inset-x-2 bottom-2 flex max-h-[62%] animate-pop flex-col overflow-y-auto rounded-2xl bg-white p-5 shadow-[var(--sh-o-menu)] [--gap:0ms] md:inset-x-auto md:top-4 md:right-4 md:bottom-4 md:max-h-none md:w-[340px]"
    >
      <div className="flex items-start gap-3">
        <IconSquare look={look} />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-[var(--o-ink-3)]">{kicker}</p>
          <h2 className="truncate text-[15px] font-semibold">{title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-[9px] text-[var(--o-ink-3)] hover:bg-[var(--o-hover)] hover:text-[var(--o-ink)]"
        >
          <X size={16} />
        </button>
      </div>

      <div className="mt-6 space-y-4">
        {isTrigger && (
          <>
            <Field label="Starts when someone">
              <Select
                value={trigger.type}
                options={TRIGGER_TYPES.map((t) => ({ value: t.id, label: t.label }))}
                onChange={(type) =>
                  onTrigger(
                    type === "tag_added"
                      ? { type, tag: tags[0] ?? "" }
                      : type === "stage_changed"
                        ? { type, stage: "customer" }
                        : type === "form_submitted"
                          ? { type }
                          : { type: "subscribed" },
                  )
                }
              />
            </Field>
            {trigger.type === "tag_added" && (
              <Field label="Tag">
                <TagInput value={trigger.tag} tags={tags} onChange={(tag) => onTrigger({ type: "tag_added", tag })} />
              </Field>
            )}
            {trigger.type === "stage_changed" && (
              <Field label="Stage">
                <Select value={trigger.stage} options={STAGE_OPTIONS} onChange={(stage) => onTrigger({ type: "stage_changed", stage })} />
              </Field>
            )}
            {trigger.type === "form_submitted" && (
              <Field label="Form (optional)">
                <input
                  className={FIELD}
                  value={trigger.form ?? ""}
                  maxLength={80}
                  placeholder="Any form"
                  onChange={(e) => onTrigger({ type: "form_submitted", form: e.target.value || undefined })}
                />
              </Field>
            )}
            <p className="text-xs leading-5 text-[var(--o-ink-3)]">People who are already in this automation don’t start it again until they finish.</p>
            <Stats
              rows={[
                ["Entered", formatNumber(stats.entered)],
                ["In the flow now", formatNumber(stats.inFlow)],
                ["Finished", formatNumber(stats.finished)],
                ...(stats.exited ? ([["Left (unsubscribed)", formatNumber(stats.exited)]] as [string, string][]) : []),
                ...(stats.failed ? ([["Stopped with an error", formatNumber(stats.failed)]] as [string, string][]) : []),
              ]}
            />
          </>
        )}

        {step?.type === "email" && (
          <>
            <Field label="Subject">
              <input className={FIELD} value={step.subject ?? ""} maxLength={200} placeholder="Write a subject" onChange={(e) => onPatch({ subject: e.target.value })} />
            </Field>
            <Field label="Preview text">
              <input
                className={FIELD}
                value={step.preview ?? ""}
                maxLength={300}
                placeholder="Shown after the subject in inboxes"
                onChange={(e) => onPatch({ preview: e.target.value })}
              />
            </Field>
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--o-ink-2)]">Email</span>
              <MiniEditor initial={step.body ?? ""} onChange={(body) => onPatch({ body })} />
              <p className="mt-1.5 text-xs text-[var(--o-ink-3)]">
                Personalize with <code className="font-mono">{"{{first_name}}"}</code>. A footer with the unsubscribe link is added.
              </p>
            </div>
            {!step.subject?.trim() && <p className="text-xs text-[var(--o-warn)]">Without a subject this email is skipped.</p>}
            <Stats
              rows={[
                ["Sent", formatNumber(st?.sent ?? 0)],
                ["Opened", st?.sent ? `${formatNumber(st.opened ?? 0)} · ${pct(st.opened ?? 0, st.sent)}` : "—"],
                ["Clicked", st?.sent ? `${formatNumber(st.clicked ?? 0)} · ${pct(st.clicked ?? 0, st.sent)}` : "—"],
              ]}
            />
          </>
        )}

        {step?.type === "wait" && (
          <div className="grid grid-cols-[1fr_1.2fr] gap-2">
            <Field label="Wait for">
              <input
                type="number"
                min={1}
                max={365}
                className={cn(FIELD, "tabular-nums")}
                value={step.amount ?? 1}
                onChange={(e) => onPatch({ amount: Math.max(1, Math.min(365, Math.round(Number(e.target.value)) || 1)) })}
              />
            </Field>
            <Field label="Unit">
              <Select
                value={step.unit ?? "days"}
                options={[
                  { value: "minutes", label: "Minutes" },
                  { value: "hours", label: "Hours" },
                  { value: "days", label: "Days" },
                ]}
                onChange={(unit) => onPatch({ unit })}
              />
            </Field>
          </div>
        )}

        {step?.type === "condition" && (
          <>
            <Field label="If they">
              <Select<ConditionCheck> value={step.check ?? "opened_previous"} options={CHECKS.map((c) => ({ value: c.id, label: c.label }))} onChange={(check) => onPatch({ check })} />
            </Field>
            {step.check === "has_tag" && (
              <Field label="Tag">
                <TagInput value={step.tag ?? ""} tags={tags} onChange={(tag) => onPatch({ tag })} />
              </Field>
            )}
            <p className="text-xs leading-5 text-[var(--o-ink-3)]">
              Checked when someone reaches this step{step.check === "opened_previous" || step.check === "clicked_previous" ? ", against the last email this automation sent them" : ""}. Yes goes left, No goes
              right.
            </p>
            <Stats rows={[["Yes", formatNumber(st?.yes ?? 0)], ["No", formatNumber(st?.no ?? 0)]]} />
          </>
        )}

        {step?.type === "action" && (
          <>
            <Field label="Then">
              <Select
                value={step.action ?? "add_tag"}
                options={[
                  { value: "add_tag", label: "Add a tag" },
                  { value: "notify", label: "Notify the team" },
                ]}
                onChange={(action) => onPatch(action === "notify" ? { action, message: step.message ?? "" } : { action, tag: step.tag ?? "Engaged" })}
              />
            </Field>
            {step.action === "notify" ? (
              <Field label="Message">
                <input className={FIELD} value={step.message ?? ""} maxLength={300} placeholder="Shows on the home timeline" onChange={(e) => onPatch({ message: e.target.value })} />
              </Field>
            ) : (
              <Field label="Tag">
                <TagInput value={step.tag ?? ""} tags={tags} onChange={(tag) => onPatch({ tag })} />
              </Field>
            )}
            <Stats rows={[["Reached", formatNumber(st?.reached ?? 0)]]} />
          </>
        )}

        {step?.type === "crm" && (
          <>
            <Field label="Move to stage">
              <Select value={step.stage ?? "mql"} options={STAGE_OPTIONS} onChange={(stage) => onPatch({ stage })} />
            </Field>
            <Stats rows={[["Moved", formatNumber(st?.reached ?? 0)]]} />
          </>
        )}

        {step?.type === "social" && (
          <>
            <Field label="Then">
              <Select value={step.tag ?? "Retarget"} options={SOCIAL_AUDIENCES.map((a) => ({ value: a.tag, label: a.label }))} onChange={(tag) => onPatch({ tag })} />
            </Field>
            <p className="text-xs leading-5 text-[var(--o-ink-3)]">Tags them “{step.tag ?? "Retarget"}” in CRM, so the audience can be exported for ads.</p>
            <Stats rows={[["Added", formatNumber(st?.reached ?? 0)]]} />
          </>
        )}
      </div>

      {step && (
        <div className="mt-auto pt-6">
          <Button variant="quiet" size="app" onClick={onRemove} className="text-[var(--o-bad)] hover:text-[var(--o-bad)]">
            <Trash />
            {step.type === "condition" ? "Remove step and its branches" : "Remove step"}
          </Button>
        </div>
      )}
    </aside>
  );
}

function Stats({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-[var(--o-line)] rounded-xl bg-[var(--o-fill)] px-3.5 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex h-9 items-center justify-between gap-3">
          <dt className="text-[var(--o-ink-3)]">{k}</dt>
          <dd className="truncate font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
