// SPDX-FileCopyrightText: 2026 Junctura Contributors
// SPDX-License-Identifier: Apache-2.0
import { History } from "lucide-react";
import type { JSX } from "react";
import { cn } from "../lib/cn";

export function provenanceHref({ consoleUrl, ownerAppId, collection, id }: {
  consoleUrl?: string | null;
  ownerAppId?: string | null;
  collection: string;
  id: string;
}): string | null {
  const base = consoleUrl?.trim();
  if (!base || !/^https?:\/\//i.test(base) || !URL.canParse(base)) return null;
  if (!ownerAppId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ownerAppId)) return null;
  if (!/^[a-z][a-z0-9_-]{0,62}$/.test(collection) || !id) return null;

  const params = new URLSearchParams({ ownerAppId, collection, id });
  const consoleBase = base.split(/[?#]/, 1)[0]!.replace(/\/+$/, "");
  return `${consoleBase}/#/lineage?${params}`;
}

export function ProvenanceLink({ consoleUrl, ownerAppId, collection, recordId, className }: {
  consoleUrl?: string | null;
  ownerAppId?: string | null;
  collection: string;
  recordId: string;
  className?: string;
}): JSX.Element | null {
  const href = provenanceHref({ consoleUrl, ownerAppId, collection, id: recordId });
  if (href === null) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Xem nguồn gốc của ${recordId}`}
      className={cn(
        "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-control bg-surface px-2.5 text-xs font-medium text-ink transition-colors hover:border-ink-2 hover:bg-surface-2",
        className,
      )}
    >
      <History aria-hidden className="size-3.5" />
      Xem nguồn gốc
    </a>
  );
}
