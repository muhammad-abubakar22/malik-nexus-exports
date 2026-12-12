import type { Division, InquiryItem } from '../types/content';
import { siteConfig } from '../data/site.config';
import { pauseLenis, resumeLenis } from './lenis';

export const INQUIRY_STORAGE_KEY = 'malik_nexus_inquiry_v1';

let inquiryBound = false;
let toastTimerId: number | null = null;
let toastRemainingMs = 3800;
let toastStartedAt = 0;
let toastPaused = false;
let lastFocusedBeforeDrawer: HTMLElement | null = null;

export function getInquiryItems(): InquiryItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(INQUIRY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as InquiryItem[]) : [];
  } catch (_err) {
    return [];
  }
}

function saveInquiryItems(items: InquiryItem[]): void {
  try {
    localStorage.setItem(INQUIRY_STORAGE_KEY, JSON.stringify(items));
  } catch (_err) {
    // Ignore storage quota / privacy mode errors
  }
  window.dispatchEvent(new CustomEvent('mnx:inquiry-updated', { detail: { items } }));
}

export function addInquiryItem(
  entry: Omit<InquiryItem, 'addedAt'>,
): { items: InquiryItem[]; isNew: boolean } {
  const items = getInquiryItems();
  const existingIndex = items.findIndex((i) => i.id === entry.id);
  if (existingIndex !== -1) {
    return { items, isNew: false };
  }
  const next: InquiryItem[] = [...items, { ...entry, addedAt: Date.now() }];
  saveInquiryItems(next);
  return { items: next, isNew: true };
}

export function updateInquiryQuantity(id: string, quantityNote: string): InquiryItem[] {
  const items = getInquiryItems().map((item) =>
    item.id === id ? { ...item, quantityNote } : item,
  );
  saveInquiryItems(items);
  return items;
}

export function removeInquiryItem(id: string): InquiryItem[] {
  const items = getInquiryItems().filter((item) => item.id !== id);
  saveInquiryItems(items);
  return items;
}

export function buildInquiryPlainSummary(items: InquiryItem[]): string {
  if (items.length === 0) return '';
  const lines = items.map((item) => {
    const parts = [`- ${item.label}`];
    if (item.country && !item.label.includes(item.country)) {
      parts.push(`(${item.country})`);
    }
    if (item.quantityNote && item.quantityNote.trim()) {
      parts.push(`— ${item.quantityNote.trim()}`);
    }
    return parts.join(' ');
  });
  return `Saved inquiry items:\n${lines.join('\n')}`;
}

export function buildInquiryWhatsAppUrl(items: InquiryItem[]): string {
  const header = 'Hello Malik Nexus Exports, I would like a quotation for the following items:\n';
  const body = items
    .map((item) => {
      const qty = item.quantityNote?.trim() ? ` (${item.quantityNote.trim()})` : '';
      return `• ${item.label}${qty}`;
    })
    .join('\n');
  return `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(header + body)}`;
}

export function syncHeaderInquiryBadge(animatePulse = false): void {
  const btn = document.getElementById('header-inquiry-btn');
  const countEl = document.getElementById('header-inquiry-count');
  if (!btn || !countEl) return;

  const count = getInquiryItems().length;
  countEl.textContent = String(count);
  btn.hidden = count === 0;
  btn.setAttribute(
    'aria-label',
    count > 0 ? `Open inquiry list (${count} items)` : 'Open inquiry list',
  );

  if (animatePulse && count > 0) {
    btn.classList.remove('is-pulsing');
    // Force reflow to restart CSS keyframe pulse cleanly
    void btn.offsetWidth;
    btn.classList.add('is-pulsing');
  }
}

export function renderInquiryDrawer(): void {
  const drawer = document.getElementById('inquiry-drawer');
  if (!drawer) return;

  const listEl = drawer.querySelector<HTMLElement>('[data-inquiry-drawer-list]');
  const emptyEl = drawer.querySelector<HTMLElement>('[data-inquiry-drawer-empty]');
  const footerEl = drawer.querySelector<HTMLElement>('[data-inquiry-drawer-footer]');
  const countEl = drawer.querySelector<HTMLElement>('[data-inquiry-drawer-count]');
  const waLink = drawer.querySelector<HTMLAnchorElement>('[data-inquiry-drawer-whatsapp]');
  if (!listEl || !emptyEl || !footerEl) return;

  const items = getInquiryItems();
  if (countEl) {
    countEl.textContent = String(items.length).padStart(2, '0');
  }

  listEl.innerHTML = '';

  if (items.length === 0) {
    emptyEl.hidden = false;
    footerEl.hidden = true;
    return;
  }

  emptyEl.hidden = true;
  footerEl.hidden = false;

  items.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'inq-drawer-item';

    const top = document.createElement('div');
    top.className = 'inq-drawer-item__top';

    const info = document.createElement('div');
    info.className = 'inq-drawer-item__info';

    if (item.division) {
      const tag = document.createElement('span');
      tag.className = 'type-eyebrow inq-drawer-item__tag';
      tag.textContent = item.division === 'export' ? 'Export' : 'Import';
      info.appendChild(tag);
    }

    const title = document.createElement('p');
    title.className = 'type-body inq-drawer-item__label';
    title.textContent = item.label;
    info.appendChild(title);

    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'inq-drawer-item__remove';
    removeBtn.setAttribute('aria-label', `Remove ${item.label} from inquiry list`);
    removeBtn.dataset.inquiryRemove = item.id;
    removeBtn.textContent = '×';

    top.appendChild(info);
    top.appendChild(removeBtn);

    const noteInput = document.createElement('input');
    noteInput.type = 'text';
    noteInput.className = 'inq-drawer-item__qty';
    noteInput.placeholder = 'Quantity, grade, or port note (optional)';
    noteInput.value = item.quantityNote ?? '';
    noteInput.setAttribute('aria-label', `Quantity or destination note for ${item.label}`);
    noteInput.dataset.inquiryQty = item.id;

    li.appendChild(top);
    li.appendChild(noteInput);
    listEl.appendChild(li);
  });

  if (waLink) {
    waLink.href = buildInquiryWhatsAppUrl(items);
  }
}

export function openInquiryDrawer(): void {
  const drawer = document.getElementById('inquiry-drawer');
  if (!drawer) return;

  renderInquiryDrawer();
  hideInquiryToast();

  lastFocusedBeforeDrawer =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;

  drawer.dataset.open = 'true';
  drawer.setAttribute('aria-hidden', 'false');
  pauseLenis();

  const closeBtn = drawer.querySelector<HTMLButtonElement>('[data-inquiry-drawer-close]');
  window.setTimeout(() => closeBtn?.focus(), 50);
}

export function closeInquiryDrawer(): void {
  const drawer = document.getElementById('inquiry-drawer');
  if (!drawer || drawer.dataset.open !== 'true') return;

  drawer.dataset.open = 'false';
  drawer.setAttribute('aria-hidden', 'true');
  resumeLenis();

  if (lastFocusedBeforeDrawer && document.contains(lastFocusedBeforeDrawer)) {
    lastFocusedBeforeDrawer.focus();
  }
  lastFocusedBeforeDrawer = null;
}

function clearToastTimer(): void {
  if (toastTimerId !== null) {
    window.clearTimeout(toastTimerId);
    toastTimerId = null;
  }
}

function scheduleToastDismiss(ms: number): void {
  clearToastTimer();
  toastStartedAt = Date.now();
  toastRemainingMs = ms;
  toastTimerId = window.setTimeout(() => {
    hideInquiryToast();
  }, ms);
}

export function showInquiryToast(label: string, alreadyPresent = false): void {
  const toast = document.getElementById('inquiry-toast');
  const textEl = toast?.querySelector<HTMLElement>('[data-inquiry-toast-text]');
  if (!toast || !textEl) return;

  textEl.textContent = alreadyPresent ? `In list: ${label}` : `Added ${label}`;
  toast.hidden = false;
  toast.dataset.visible = 'true';
  toastPaused = false;
  scheduleToastDismiss(3800);
}

export function hideInquiryToast(): void {
  clearToastTimer();
  const toast = document.getElementById('inquiry-toast');
  if (!toast) return;
  toast.dataset.visible = 'false';
  toast.hidden = true;
}

function flipAddButtonFeedback(btn: HTMLElement): void {
  if (btn.dataset.flipping === 'true') return;
  btn.dataset.flipping = 'true';

  const primary = btn.querySelector<HTMLElement>('.split-roll__primary');
  const clone = btn.querySelector<HTMLElement>('.split-roll__clone');
  const directSpan = !primary ? btn.querySelector<HTMLElement>('span') : null;

  const prevPrimary = primary?.textContent ?? null;
  const prevText = !primary && !directSpan ? btn.textContent : null;
  const prevDirect = directSpan?.textContent ?? null;

  if (primary && clone) {
    primary.textContent = 'Added ✓';
    clone.textContent = 'Added ✓';
  } else if (directSpan) {
    directSpan.textContent = 'Added ✓';
  } else {
    btn.textContent = 'Added ✓';
  }

  window.setTimeout(() => {
    if (primary && clone && prevPrimary !== null) {
      primary.textContent = prevPrimary;
      clone.textContent = prevPrimary;
    } else if (directSpan && prevDirect !== null) {
      directSpan.textContent = prevDirect;
    } else if (prevText !== null) {
      btn.textContent = prevText;
    }
    delete btn.dataset.flipping;
  }, 1600);
}

export function syncInquiryFormsBanner(): void {
  const items = getInquiryItems();
  const params = new URLSearchParams(window.location.search);
  const fromList = params.get('from') === 'list';

  document.querySelectorAll<HTMLFormElement>('[data-inquiry-form]').forEach((form) => {
    const banner = form.querySelector<HTMLElement>('[data-saved-list-banner]');
    const labelEl = form.querySelector<HTMLElement>('[data-saved-list-label]');
    const msgInput = form.querySelector<HTMLTextAreaElement>('textarea[name="message"]');

    if (banner && labelEl) {
      if (items.length > 0) {
        banner.hidden = false;
        labelEl.textContent = `Saved Inquiry List (${items.length} ${items.length === 1 ? 'item' : 'items'})`;
      } else {
        banner.hidden = true;
      }
    }

    if (fromList && items.length > 0 && msgInput && !msgInput.dataset.listPrefilled) {
      msgInput.dataset.listPrefilled = 'true';
      const summary = buildInquiryPlainSummary(items);
      msgInput.value = msgInput.value.trim()
        ? `${msgInput.value.trim()}\n\n${summary}`
        : summary;

      const divisions = new Set(items.map((i) => i.division).filter(Boolean));
      if (divisions.size === 1) {
        const onlyDiv = Array.from(divisions)[0];
        const radioVal = onlyDiv === 'export' ? 'Buy from Pakistan' : 'Source into Pakistan';
        const radio = form.querySelector<HTMLInputElement>(`input[value="${radioVal}"]`);
        if (radio) radio.checked = true;
      }
    }
  });
}

export function initInquirySystem(): void {
  syncHeaderInquiryBadge(false);
  renderInquiryDrawer();
  syncInquiryFormsBanner();

  if (inquiryBound) return;
  inquiryBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const addBtn = target.closest<HTMLElement>('[data-inquiry-add]');
    if (addBtn) {
      const id = addBtn.dataset.itemId || addBtn.dataset.itemLabel || '';
      const label = addBtn.dataset.itemLabel || id;
      if (!id || !label) return;

      const divisionRaw = addBtn.dataset.division;
      const division: Division | undefined =
        divisionRaw === 'export' || divisionRaw === 'import' ? divisionRaw : undefined;

      const { isNew } = addInquiryItem({
        id,
        label,
        categorySlug: addBtn.dataset.categorySlug || undefined,
        division,
        country: addBtn.dataset.country || undefined,
      });

      flipAddButtonFeedback(addBtn);
      syncHeaderInquiryBadge(true);
      renderInquiryDrawer();
      syncInquiryFormsBanner();
      showInquiryToast(label, !isNew);
      return;
    }

    if (target.closest('#header-inquiry-btn') || target.closest('[data-inquiry-toast-view]')) {
      openInquiryDrawer();
      return;
    }

    if (
      target.closest('#inquiry-drawer [data-inquiry-drawer-close]') ||
      target.closest('#inquiry-drawer [data-inquiry-drawer-scrim]') ||
      target.closest('#inquiry-drawer a[href^="/exports"], #inquiry-drawer a[href^="/imports"], #inquiry-drawer a[href^="/contact"]')
    ) {
      closeInquiryDrawer();
      return;
    }

    if (target.closest('[data-inquiry-toast-close]')) {
      hideInquiryToast();
      return;
    }

    const removeBtn = target.closest<HTMLElement>('[data-inquiry-remove]');
    if (removeBtn) {
      const id = removeBtn.dataset.inquiryRemove ?? '';
      if (!id) return;
      removeInquiryItem(id);
      syncHeaderInquiryBadge(false);
      renderInquiryDrawer();
      syncInquiryFormsBanner();
      return;
    }

    const attachBtn = target.closest<HTMLElement>('[data-attach-saved-list]');
    if (attachBtn) {
      const form = attachBtn.closest('form');
      const msg = form?.querySelector<HTMLTextAreaElement>('textarea[name="message"]');
      const items = getInquiryItems();
      if (msg && items.length > 0) {
        const summary = buildInquiryPlainSummary(items);
        if (!msg.value.includes('Saved inquiry items:')) {
          msg.value = msg.value.trim() ? `${msg.value.trim()}\n\n${summary}` : summary;
        }
        msg.focus();
      }
    }
  });

  document.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement)) return;
    const id = target.dataset.inquiryQty;
    if (!id) return;
    const updated = updateInquiryQuantity(id, target.value);
    const waLink = document.querySelector<HTMLAnchorElement>('[data-inquiry-drawer-whatsapp]');
    if (waLink) {
      waLink.href = buildInquiryWhatsAppUrl(updated);
    }
  });

  // Toast pause on hover / focus
  const toastEl = document.getElementById('inquiry-toast');
  if (toastEl) {
    const pauseToast = () => {
      if (toastPaused || toastEl.hidden) return;
      toastPaused = true;
      const elapsed = Date.now() - toastStartedAt;
      toastRemainingMs = Math.max(400, toastRemainingMs - elapsed);
      clearToastTimer();
    };
    const resumeToast = () => {
      if (!toastPaused || toastEl.hidden) return;
      toastPaused = false;
      scheduleToastDismiss(toastRemainingMs);
    };
    toastEl.addEventListener('mouseenter', pauseToast);
    toastEl.addEventListener('mouseleave', resumeToast);
    toastEl.addEventListener('focusin', pauseToast);
    toastEl.addEventListener('focusout', resumeToast);
  }

  document.addEventListener('keydown', (event) => {
    const drawer = document.getElementById('inquiry-drawer');
    if (drawer && drawer.dataset.open === 'true') {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeInquiryDrawer();
        return;
      }
      if (event.key === 'Tab') {
        const focusables = Array.from(
          drawer.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
      return;
    }

    const toast = document.getElementById('inquiry-toast');
    if (toast && !toast.hidden && event.key === 'Escape') {
      hideInquiryToast();
    }
  });
}
