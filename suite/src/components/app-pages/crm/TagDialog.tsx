"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Tag } from "@/components/ui/parts";
import { Dialog, FIELD, FormError, Label } from "./Dialog";

/**
 * "Add to list" and "Send campaign" from the selection dock. Lists are tags: the selected
 * people get the tag, and a campaign's audience is everyone with that tag.
 */
export function TagDialog({
  mode,
  count,
  tags,
  initial,
  onClose,
  onSubmit,
}: {
  mode: "list" | "campaign";
  count: number;
  tags: string[];
  initial: string;
  onClose: () => void;
  /** Resolves with an error message, or null on success. */
  onSubmit: (tag: string) => Promise<string | null>;
}) {
  const [tag, setTag] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const listId = useId();
  const noun = `${count} ${count === 1 ? "person" : "people"}`;
  const suggestions = tags.filter((t) => !t.startsWith("Direct-")).slice(0, 8);

  return (
    <Dialog
      label={mode === "list" ? "Add to list" : "Send campaign"}
      title={mode === "list" ? `Add ${noun} to a list` : `Send a campaign to ${noun}`}
      description={
        mode === "list"
          ? "Lists are tags. Adding a tag can start automations that listen for it."
          : "MRKT tags them, then opens a draft whose audience is everyone with this tag."
      }
      onClose={onClose}
      busy={busy}
    >
      <form
        className="mt-5 grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!tag.trim() || busy) return;
          setBusy(true);
          setError(null);
          const err = await onSubmit(tag.trim());
          setBusy(false);
          if (err) setError(err);
        }}
      >
        <Label text="List">
          <input autoFocus list={listId} value={tag} onChange={(e) => setTag(e.target.value)} maxLength={60} placeholder="Spring launch" className={FIELD} />
          <datalist id={listId}>
            {suggestions.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </Label>
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {suggestions.map((t) => (
              <button key={t} type="button" onClick={() => setTag(t)} className="rounded transition-opacity hover:opacity-80">
                <Tag color={t === tag ? "blue" : "gray"}>{t}</Tag>
              </button>
            ))}
          </div>
        )}
        <FormError>{error}</FormError>
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="raised" size="app" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" variant="ink" size="app" disabled={!tag.trim() || busy}>
            {busy ? "Working…" : mode === "list" ? "Add to list" : "Create draft"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
