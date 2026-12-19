import type { CSSProperties, ReactNode } from "react";
import {
  CaretRight,
  CursorClick,
  Eye,
  Flask,
  Image as ImageIcon,
  ListBullets,
  Minus,
  PaperPlaneTilt,
  TextB,
  TextHOne,
  TextHTwo,
  TextItalic,
} from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { ModuleIcon } from "@/components/ui/ModuleIcon";
import { StatusBadge } from "@/components/ui/parts";

const SLASH: Array<{ label: string; icon: ReactNode }> = [
  { label: "Heading 1", icon: <TextHOne size={13} /> },
  { label: "Image", icon: <ImageIcon size={13} /> },
  { label: "Button", icon: <CursorClick size={13} /> },
  { label: "Divider", icon: <Minus size={13} /> },
];

const BTN = "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12px] font-medium";

/** Hero demo, Email tab: MailCheap composer with a slash menu that opens after 1.2s. */
export function HeroEmailScene() {
  return (
    <div className="flex h-full flex-col text-[13px]">
      <div className="flex items-center gap-2">
        <ModuleIcon module="email" size={20} variant="soft" />
        <span className="text-muted-foreground max-sm:hidden">Campaigns</span>
        <CaretRight size={11} className="text-muted-foreground max-sm:hidden" />
        <span className="font-medium">New campaign</span>
        <div className="ml-auto flex items-center gap-1.5">
          <StatusBadge tone="neutral" compact className="max-md:hidden">
            Draft
          </StatusBadge>
          <span className={cn(BTN, "border border-border/70 max-md:hidden")}>
            <Flask size={13} /> Test
          </span>
          <span className={cn(BTN, "border border-border/70 max-sm:hidden")}>
            <Eye size={13} /> Preview
          </span>
          <span className={cn(BTN, "bg-foreground text-white")}>
            <PaperPlaneTilt size={13} weight="fill" /> Send
          </span>
        </div>
      </div>

      <div className="mt-4 flex-1 rounded-xl bg-card shadow-border">
        <div className="flex h-10 items-center gap-4 border-b border-border/60 px-4">
          <span className="w-14 shrink-0 text-muted-foreground">Subject</span>
          <span className="truncate font-medium">Spring launch: six tools, one record</span>
        </div>
        <div className="flex h-10 items-center gap-4 border-b border-border/60 px-4">
          <span className="w-14 shrink-0 text-muted-foreground">Preview</span>
          <span className="truncate text-muted-foreground">One record for every contact, email and post.</span>
        </div>
        <div className="flex h-9 items-center gap-3 border-b border-border/60 px-4 text-muted-foreground">
          <TextB size={14} weight="bold" />
          <TextItalic size={14} />
          <TextHTwo size={14} />
          <ListBullets size={14} />
          <ImageIcon size={14} />
        </div>
        <div className="mx-auto max-w-[460px] px-5 pt-6 pb-8">
          <p className="text-[18px] font-semibold tracking-tight">Six tools, one record</p>
          <p className="mt-3 leading-6 text-foreground/80">Hi Maya,</p>
          <p className="mt-2 leading-6 text-foreground/80">
            This spring we put contacts, email, publishing and analytics in one app. Every open and click now lands on
            the same record your sales team uses.
          </p>
          <div className="relative mt-3 flex items-center leading-6">
            <span className="text-foreground/80">/</span>
            <span className="ml-px inline-block h-4 w-px animate-blink bg-foreground" />
            <div
              className="absolute top-full left-0 z-10 mt-1.5 w-44 animate-pop rounded-xl border border-border/70 bg-card p-1 shadow-lg"
              style={{ "--i": 1, "--gap": "1200ms" } as CSSProperties}
            >
              {SLASH.map((item, i) => (
                <div
                  key={item.label}
                  className={cn("flex h-8 items-center gap-2 rounded-lg px-1.5", i === 0 && "bg-muted")}
                >
                  <span className="grid size-[22px] place-items-center rounded-md border border-border bg-card text-foreground/80">
                    {item.icon}
                  </span>
                  {item.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
