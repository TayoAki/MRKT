import type { Metadata } from "next";
import { CaretLeft, WarningCircle } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { EmptyState, Panel } from "@/components/app/Panel";
import { Composer } from "@/components/app-pages/email/Composer";
import { Button } from "@/components/ui/Button";
import { requireUser } from "@/server/auth";
import { getComposerData } from "@/server/email/queries";

export const metadata: Metadata = { title: "Compose · MRKT" };
export const instant = false;

/**
 * SITE_SPEC 7.5 — campaign composer, full width (no PageHead). `?id=` loads a campaign; without it
 * the composer creates a draft and replaces the URL.
 */
export default async function ComposePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser();
  const { id } = await searchParams;
  if (typeof id !== "string" || !id) return <Composer data={null} />;
  const data = /^[0-9a-f-]{36}$/i.test(id) ? await getComposerData(id) : null;
  if (!data) {
    return (
      <div className="px-6 pb-8">
        <div className="flex h-16 items-center">
          <Link href="/app/email" aria-label="Back to campaigns" className="grid size-8 place-items-center rounded-[9px] text-[var(--o-ink-2)] hover:bg-[var(--o-hover)]">
            <CaretLeft size={16} weight="bold" />
          </Link>
        </div>
        <Panel className="mx-auto max-w-2xl">
          <EmptyState
            icon={<WarningCircle />}
            title="This campaign doesn't exist"
            action={
              <Button variant="ink" size="app" href="/app/email/compose">
                Start a new campaign
              </Button>
            }
          >
            It may have been deleted.
          </EmptyState>
        </Panel>
      </div>
    );
  }
  return <Composer data={data} />;
}
