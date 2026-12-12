import type { ContentStatus } from '../types/content';

export const SHOW_DRAFTS = import.meta.env.PUBLIC_SHOW_DRAFTS === 'true';

const loggedDraftWarnings = new Set<string>();

export function isVisible(status: ContentStatus): boolean {
  return status === 'confirmed' || SHOW_DRAFTS;
}

export function reportHiddenDraft(scopeLabel: string, itemLabel: string): void {
  if (SHOW_DRAFTS) return;
  const key = `${scopeLabel}::${itemLabel}`;
  if (loggedDraftWarnings.has(key)) return;
  loggedDraftWarnings.add(key);
  console.warn(
    `[visibility] Production build (PUBLIC_SHOW_DRAFTS=false) excluded draft entry in "${scopeLabel}": ${itemLabel}`,
  );
}

export function filterVisible<T extends { status: ContentStatus }>(
  items: readonly T[],
  scopeLabel?: string,
  getLabel?: (item: T) => string,
): T[] {
  const visible: T[] = [];
  const hiddenLabels: string[] = [];

  for (const item of items) {
    if (isVisible(item.status)) {
      visible.push(item);
    } else if (getLabel) {
      hiddenLabels.push(getLabel(item));
    }
  }

  if (!SHOW_DRAFTS && hiddenLabels.length > 0 && scopeLabel && !loggedDraftWarnings.has(scopeLabel)) {
    loggedDraftWarnings.add(scopeLabel);
    console.warn(
      `[visibility] Production build (PUBLIC_SHOW_DRAFTS=false) excluded ${hiddenLabels.length} draft item(s) in "${scopeLabel}": ${hiddenLabels.join(', ')}`,
    );
  }

  return visible;
}
