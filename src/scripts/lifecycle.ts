import { initLenis, destroyLenis, pauseLenis, resumeLenis, scrollToTop } from './lenis';
import { initPageMotion, cleanupPageMotion } from './motion';
import { initMaps, cleanupMaps } from './map';
import {
  initInquirySystem,
  closeInquiryDrawer,
  syncHeaderInquiryBadge,
} from './inquiry';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

let persistentUiBound = false;
let lastFocusedBeforeMenu: HTMLElement | null = null;

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

export function openMobileMenu(): void {
  const menu = document.getElementById('mobile-menu');
  const trigger = document.getElementById('mobile-menu-trigger');
  const closeBtn = document.getElementById('mobile-menu-close');
  if (!menu) return;

  lastFocusedBeforeMenu =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;

  menu.dataset.open = 'true';
  menu.setAttribute('aria-hidden', 'false');
  trigger?.setAttribute('aria-expanded', 'true');
  document.body.style.overflow = 'hidden';
  pauseLenis();

  window.setTimeout(() => closeBtn?.focus(), 60);
}

export function closeMobileMenu(): void {
  const menu = document.getElementById('mobile-menu');
  const trigger = document.getElementById('mobile-menu-trigger');
  if (!menu || menu.dataset.open !== 'true') return;

  menu.dataset.open = 'false';
  menu.setAttribute('aria-hidden', 'true');
  trigger?.setAttribute('aria-expanded', 'false');
  document.body.style.overflow = '';
  resumeLenis();

  if (lastFocusedBeforeMenu && document.contains(lastFocusedBeforeMenu)) {
    lastFocusedBeforeMenu.focus();
  }
  lastFocusedBeforeMenu = null;
}

export function closeLightbox(): void {
  const lightbox = document.getElementById('gallery-lightbox');
  if (lightbox && lightbox.dataset.open === 'true') {
    lightbox.dataset.open = 'false';
    lightbox.setAttribute('aria-hidden', 'true');
  }
}

export function closeMapDrawer(): void {
  const mapDrawer = document.querySelector<HTMLElement>('[data-map-drawer]');
  if (mapDrawer && mapDrawer.dataset.open === 'true') {
    mapDrawer.dataset.open = 'false';
    mapDrawer.setAttribute('aria-hidden', 'true');
  }
}

export function syncPersistedHeaderState(): void {
  const main = document.getElementById('main-content');
  const header = document.getElementById('site-header');
  if (!header) return;

  const wasHidden = header.dataset.hidden === 'true';
  const theme = main?.dataset.headerTheme === 'dark' ? 'dark' : 'light';
  header.dataset.headerTheme = theme;
  header.dataset.scrolled = window.scrollY > 80 ? 'true' : 'false';

  if (wasHidden) {
    header.style.transition = 'none';
    header.dataset.hidden = 'false';
    void header.offsetHeight;
    window.requestAnimationFrame(() => {
      header.style.transition = '';
    });
  } else {
    header.dataset.hidden = 'false';
  }

  const currentPath = window.location.pathname;
  header.querySelectorAll<HTMLAnchorElement>('[data-nav-href]').forEach((link) => {
    const href = link.dataset.navHref ?? '';
    const isActive =
      currentPath === href || (href !== '/' && currentPath.startsWith(`${href}/`));
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function bindPersistentUiOnce(): void {
  if (persistentUiBound) return;
  persistentUiBound = true;

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest('#mobile-menu-trigger')) {
      openMobileMenu();
      return;
    }

    if (target.closest('#mobile-menu-close')) {
      closeMobileMenu();
      return;
    }

    if (target.closest('#mobile-menu a[href]')) {
      closeMobileMenu();
      return;
    }

    if (target.closest('#staging-banner-dismiss')) {
      const banner = document.getElementById('staging-banner');
      if (banner) banner.hidden = true;
      document.documentElement.style.setProperty('--staging-banner-height', '0px');
      try {
        sessionStorage.setItem('mnx_staging_dismissed', 'true');
      } catch (_e) {
        // Ignore storage errors in restricted contexts
      }
      return;
    }

    if (target.closest('#footer-back-to-top')) {
      event.preventDefault();
      scrollToTop();
    }
  });

  document.addEventListener('keydown', (event) => {
    const menu = document.getElementById('mobile-menu');
    if (!menu || menu.dataset.open !== 'true') return;

    if (event.key === 'Escape') {
      event.preventDefault();
      closeMobileMenu();
      return;
    }

    if (event.key === 'Tab') {
      const focusables = getFocusableElements(menu);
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
  });
}

// 4-Hook Astro ClientRouter Lifecycle Contract (Section 6.6)
document.addEventListener('astro:before-preparation', () => {
  closeMobileMenu();
  closeInquiryDrawer();
  closeLightbox();
  closeMapDrawer();
});

document.addEventListener('astro:before-swap', () => {
  cleanupMaps();
  cleanupPageMotion();
  destroyLenis();
});

document.addEventListener('astro:after-swap', () => {
  document.documentElement.classList.add('js');
  const banner = document.getElementById('staging-banner');
  const bannerActive = banner && !banner.hidden;
  document.documentElement.style.setProperty(
    '--staging-banner-height',
    bannerActive ? '36px' : '0px',
  );
  syncPersistedHeaderState();
  syncHeaderInquiryBadge(false);
});

document.addEventListener('astro:page-load', () => {
  bindPersistentUiOnce();
  syncPersistedHeaderState();
  initInquirySystem();
  initLenis();
  initPageMotion();
  initMaps();
  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  document.fonts.ready.then(() => {
    ScrollTrigger.refresh();
  });
});
