import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);
ScrollTrigger.config({ ignoreMobileResize: true });

let activeGsapContext: gsap.Context | null = null;
let activeMatchMedia: gsap.MatchMedia | null = null;
let safetyTimerId: number | null = null;
let extraCleanups: Array<() => void> = [];

function revealImmediately(el: HTMLElement): void {
  el.style.opacity = '1';
  el.style.transform = 'none';
  el.style.clipPath = 'none';
  if (el.dataset.reveal === 'stagger' || el.dataset.reveal === 'why-stagger') {
    Array.from(el.children).forEach((child) => {
      if (child instanceof HTMLElement) {
        child.style.opacity = '1';
        child.style.transform = 'none';
      }
    });
  }
}

function setupHeaderScroll(): void {
  const header = document.getElementById('site-header');
  const progressBar = document.getElementById('header-scroll-progress');
  if (!header) return;

  let lastY = window.scrollY;
  let ticking = false;

  const updateHeader = () => {
    const y = window.scrollY;
    header.dataset.scrolled = y > 80 ? 'true' : 'false';

    if (y > 140 && y > lastY + 4) {
      header.dataset.hidden = 'true';
    } else if (y < lastY - 4 || y <= 140) {
      header.dataset.hidden = 'false';
    }
    lastY = y;

    if (progressBar) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, y / maxScroll));
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    ticking = false;
  };

  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateHeader);
    }
  };

  updateHeader();
  window.addEventListener('scroll', onScroll, { passive: true });
  extraCleanups.push(() => window.removeEventListener('scroll', onScroll));
}

function setupHeroMotion(): void {
  const hero = document.querySelector<HTMLElement>('.hero');
  if (hero) {
    const upper = hero.querySelector<HTMLElement>('[data-hero-scene]');
    const rule = hero.querySelector<HTMLElement>('[data-hero-rule]');
    const title = hero.querySelector<HTMLElement>('[data-hero-title]');
    const sub = hero.querySelector<HTMLElement>('[data-hero-sub]');
    const actions = hero.querySelector<HTMLElement>('[data-hero-actions]');
    const desktopMedia = hero.querySelector<HTMLElement>('[data-hero-media-desktop]');
    const desktopImg = desktopMedia?.querySelector<HTMLImageElement>('img') ?? null;

    let hasSeenHero = false;
    try {
      hasSeenHero = sessionStorage.getItem('mnx_hero_seen') === 'true';
    } catch (_e) {
      hasSeenHero = false;
    }

    const gutterPx = upper
      ? Math.round(parseFloat(window.getComputedStyle(upper).paddingLeft) || 24)
      : 24;
    const isWide = window.innerWidth >= 768;

    if (!hasSeenHero) {
      const tl = gsap.timeline();

      if (rule) {
        tl.fromTo(
          rule,
          { scaleX: 0 },
          { scaleX: 1, transformOrigin: 'left center', duration: 0.8, ease: 'power3.out' },
          0,
        );
      }

      if (title) {
        const split = SplitText.create(title, { type: 'lines', mask: 'lines' });
        tl.from(
          split.lines,
          {
            yPercent: 105,
            duration: 0.95,
            stagger: 0.105,
            ease: 'power4.out',
            onComplete: () => split.revert(),
          },
          0.06,
        );
      }

      const asideTargets = [sub, actions].filter(Boolean);
      if (asideTargets.length > 0) {
        tl.fromTo(
          asideTargets,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.75, stagger: 0.09, ease: 'power3.out' },
          0.3,
        );
      }

      if (isWide && desktopMedia) {
        tl.fromTo(
          desktopMedia,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.9,
            ease: 'power2.out',
          },
          0.16,
        );
        if (desktopImg) {
          tl.fromTo(
            desktopImg,
            { scale: 1.045 },
            { scale: 1.0, duration: 1.05, ease: 'power3.out' },
            0.16,
          );
        }
      }

      try {
        sessionStorage.setItem('mnx_hero_seen', 'true');
      } catch (_e) {
        // Ignore storage failures
      }
    } else {
      gsap.fromTo(hero, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power2.out' });
    }

    if (isWide && desktopMedia) {
      gsap.fromTo(
        desktopMedia,
        { clipPath: `inset(0px ${gutterPx}px 0px ${gutterPx}px)` },
        {
          clipPath: 'inset(0px 0px 0px 0px)',
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: () => `+=${Math.max(220, Math.round(hero.offsetHeight * 0.45))}`,
            scrub: 0.35,
          },
        },
      );

      if (desktopImg) {
        gsap.fromTo(
          desktopImg,
          { scale: 1.0 },
          {
            scale: 1.07,
            ease: 'none',
            scrollTrigger: {
              trigger: hero,
              start: 'top top',
              end: () => `+=${Math.max(220, Math.round(hero.offsetHeight * 0.45))}`,
              scrub: 0.35,
            },
          },
        );
      }
    }

    if (upper) {
      gsap.fromTo(
        upper,
        { y: 0, opacity: 1 },
        {
          y: -44,
          opacity: 0,
          ease: 'none',
          immediateRender: false,
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: () => `+=${Math.max(220, Math.round(hero.offsetHeight * 0.45))}`,
            scrub: 0.35,
          },
        },
      );
    }
  }
}

function setupExportShowcase(allowPinning: boolean): void {
  const sections = document.querySelectorAll<HTMLElement>('[data-export-showcase]');
  sections.forEach((section) => {
    const pinFrame = section.querySelector<HTMLElement>('[data-showcase-pin]');
    const rows = Array.from(section.querySelectorAll<HTMLElement>('[data-showcase-row]'));
    const frames = Array.from(section.querySelectorAll<HTMLElement>('[data-showcase-frame]'));
    const ledger = section.querySelector<HTMLElement>('.export-showcase__ledger');
    const counter = section.querySelector<HTMLElement>('[data-showcase-counter]');
    const progress = section.querySelector<HTMLElement>('[data-showcase-progress]');
    const stageLink = section.querySelector<HTMLAnchorElement>('[data-showcase-stage-link]');
    const stageIndex = section.querySelector<HTMLElement>('[data-showcase-stage-index]');
    const stageTitle = section.querySelector<HTMLElement>('[data-showcase-stage-title]');
    const captionLink = section.querySelector<HTMLAnchorElement>('[data-showcase-caption-link]');
    const captionText = section.querySelector<HTMLElement>('[data-showcase-caption-text]');
    const total = rows.length;
    if (total === 0) return;

    const isDesktop = window.innerWidth >= 1024;
    let scrollActiveIndex = 0;
    let currentRenderedIndex = -1;
    let hoverIndex: number | null = null;
    let lastProgress = -1;

    const setProgress = progress
      ? gsap.quickTo(progress, 'scaleX', {
          duration: allowPinning ? 0.28 : 0.01,
          ease: 'power2.out',
        })
      : null;

    const applyActive = (nextIndex: number, updateProgressBar = true) => {
      if (nextIndex < 0 || nextIndex >= total) return;
      const prevIndex = currentRenderedIndex;
      const isSame = prevIndex === nextIndex;
      currentRenderedIndex = nextIndex;

      rows.forEach((row, idx) => row.classList.toggle('is-active', idx === nextIndex));

      frames.forEach((frame, idx) => {
        const isCurrent = idx === nextIndex;
        const isPrev = !isSame && prevIndex >= 0 && idx === prevIndex;
        frame.classList.toggle('is-active', isCurrent);
        frame.classList.toggle('is-previous', isPrev);

        const img = frame.querySelector('img');
        if (isSame) return;

        gsap.killTweensOf(frame);
        if (img) gsap.killTweensOf(img);

        if (!allowPinning || prevIndex === -1) {
          gsap.set(frame, {
            zIndex: isCurrent ? 3 : 1,
            opacity: isCurrent ? 1 : 0,
          });
          if (img) gsap.set(img, { scale: 1 });
          return;
        }

        if (isCurrent) {
          gsap.set(frame, { zIndex: 3 });
          gsap.fromTo(
            frame,
            { opacity: 0 },
            {
              opacity: 1,
              duration: 0.58,
              ease: 'power2.out',
              overwrite: 'auto',
            },
          );
          if (img) {
            gsap.fromTo(
              img,
              { scale: 1.05 },
              {
                scale: 1,
                duration: 0.85,
                ease: 'power3.out',
                overwrite: 'auto',
              },
            );
          }
        } else if (isPrev) {
          gsap.set(frame, { zIndex: 2, opacity: 1 });
          gsap.to(frame, {
            opacity: 0,
            delay: 0.45,
            duration: 0.2,
            ease: 'power2.out',
            overwrite: 'auto',
          });
          if (img) {
            gsap.to(img, {
              scale: 0.985,
              duration: 0.58,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          }
        } else {
          gsap.set(frame, { zIndex: 1, opacity: 0 });
          if (img) gsap.set(img, { scale: 1.04 });
        }
      });

      const activeRow = rows[nextIndex];
      const slug = activeRow?.dataset.slug ?? '';
      const title = activeRow?.dataset.title ?? '';
      const cur = String(nextIndex + 1).padStart(2, '0');
      const tot = String(total).padStart(2, '0');

      if (counter) {
        counter.textContent = `${cur} / ${tot}`;
      }
      if (setProgress && updateProgressBar) {
        setProgress((nextIndex + 1) / total);
      }
      if (stageLink && slug) {
        stageLink.href = `/exports/${slug}`;
        if (title) {
          stageLink.setAttribute('aria-label', `View ${title} details`);
        }
      }
      if (stageIndex) {
        stageIndex.textContent = cur;
      }
      if (stageTitle && title) {
        stageTitle.textContent = title;
      }
      if (captionLink && slug) {
        captionLink.href = `/exports/${slug}`;
      }
      if (captionText && title) {
        captionText.textContent = `View ${title} details`;
      }
    };

    applyActive(0);

    // Desktop hover/focus preview on inner row links (ignores touch); wheel scroll yields smoothly back to scroll control
    rows.forEach((row, idx) => {
      const link = row.querySelector<HTMLAnchorElement>('.export-showcase__row-link') ?? row.querySelector('a');
      if (!link) return;

      const onPointerEnter = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        hoverIndex = idx;
        applyActive(idx, true);
      };
      const onFocus = () => {
        hoverIndex = idx;
        applyActive(idx, true);
      };
      link.addEventListener('pointerenter', onPointerEnter);
      link.addEventListener('focus', onFocus);
      extraCleanups.push(() => {
        link.removeEventListener('pointerenter', onPointerEnter);
        link.removeEventListener('focus', onFocus);
      });
    });

    const onLedgerLeave = () => {
      hoverIndex = null;
      applyActive(scrollActiveIndex, true);
    };
    ledger?.addEventListener('mouseleave', onLedgerLeave);
    extraCleanups.push(() => ledger?.removeEventListener('mouseleave', onLedgerLeave));

    const onWheel = () => {
      if (hoverIndex !== null) {
        hoverIndex = null;
        applyActive(scrollActiveIndex, true);
      }
    };
    window.addEventListener('wheel', onWheel, { passive: true });
    extraCleanups.push(() => window.removeEventListener('wheel', onWheel));

    // Desktop 240vh Pinning (100svh pinned frame + 140vh pinSpacing)
    if (allowPinning && isDesktop && pinFrame) {
      const st = ScrollTrigger.create({
        trigger: section,
        pin: pinFrame,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * 1.4)}`,
        pinSpacing: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          if (lastProgress >= 0 && Math.abs(self.progress - lastProgress) > 0.002) {
            hoverIndex = null;
          }
          lastProgress = self.progress;

          const nextIdx = Math.min(total - 1, Math.floor(self.progress * total));
          if (nextIdx !== scrollActiveIndex) {
            scrollActiveIndex = nextIdx;
            if (hoverIndex === null) {
              applyActive(nextIdx, false);
            }
          }
          if (setProgress && hoverIndex === null) {
            const base = 1 / total;
            const ratio = base + self.progress * (1 - base);
            setProgress(ratio);
          }
        },
      });

      // Immediately sync active index on Back/Forward scroll restoration
      const restoredIdx = Math.min(total - 1, Math.floor(st.progress * total));
      scrollActiveIndex = restoredIdx;
      lastProgress = st.progress;
      applyActive(restoredIdx, true);
    }
  });
}

function setupStatementScrub(): void {
  const statements = document.querySelectorAll<HTMLElement>('[data-statement-scrub]');
  statements.forEach((el) => {
    SplitText.create(el, {
      type: 'words',
      autoSplit: true,
      onSplit(self) {
        return gsap.fromTo(
          self.words,
          { opacity: 0.16 },
          {
            opacity: 1,
            stagger: 0.04,
            ease: 'none',
            scrollTrigger: {
              trigger: el,
              start: 'top 78%',
              end: 'bottom 58%',
              scrub: 0.35,
            },
          },
        );
      },
    });
  });
}

function setupDivisionsWipes(): void {
  const container = document.querySelector<HTMLElement>('.divisions');
  const left = document.querySelector<HTMLElement>('.divisions__plate--left');
  const right = document.querySelector<HTMLElement>('.divisions__plate--right');
  const plates = [left, right].filter((p): p is HTMLElement => Boolean(p));
  if (!container || plates.length === 0) return;

  gsap.fromTo(
    plates,
    { opacity: 0, y: 24 },
    {
      opacity: 1,
      y: 0,
      duration: 0.85,
      stagger: 0.12,
      ease: 'power3.out',
      clearProps: 'transform',
      scrollTrigger: {
        trigger: container,
        start: 'top 84%',
        once: true,
      },
    },
  );
}

function setupReveals(): void {
  const maskGrids = document.querySelectorAll<HTMLElement>('[data-mask-grid]');
  const batchedMasks = new Set<HTMLElement>();

  maskGrids.forEach((grid) => {
    const tiles = Array.from(grid.querySelectorAll<HTMLElement>('[data-reveal="mask"]'));
    tiles.forEach((tile) => batchedMasks.add(tile));

    if (tiles.length > 0) {
      ScrollTrigger.batch(tiles, {
        start: 'top 90%',
        once: true,
        onEnter: (batch) => {
          batch.forEach((el, idx) => {
            const tile = el as HTMLElement;
            const img = tile.querySelector('img');
            const delay = idx * 0.065;
            gsap.fromTo(
              tile,
              { opacity: 0, y: 20 },
              {
                opacity: 1,
                y: 0,
                duration: 0.8,
                delay,
                ease: 'power3.out',
                clearProps: 'transform',
              },
            );
            if (img) {
              gsap.fromTo(
                img,
                { scale: 1.05 },
                {
                  scale: 1.0,
                  duration: 0.9,
                  delay,
                  ease: 'power3.out',
                  clearProps: 'transform',
                },
              );
            }
          });
        },
      });
    }
  });

  const elements = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));

  for (const el of elements) {
    const kind = el.dataset.reveal;

    if (kind === 'rule') {
      gsap.fromTo(
        el,
        { scaleX: 0 },
        {
          scaleX: 1,
          transformOrigin: 'left center',
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        },
      );
      continue;
    }

    if (kind === 'v-rule') {
      gsap.fromTo(
        el,
        { scaleY: 0 },
        {
          scaleY: 1,
          transformOrigin: 'top center',
          duration: 0.95,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        },
      );
      continue;
    }

    if (kind === 'fade') {
      gsap.fromTo(
        el,
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.75,
          ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        },
      );
      continue;
    }

    if (kind === 'up') {
      gsap.fromTo(
        el,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 95%', once: true },
        },
      );
      continue;
    }

    if (kind === 'mask') {
      if (batchedMasks.has(el)) continue;
      const img = el.querySelector('img');
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
      });
      tl.fromTo(
        el,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          ease: 'power3.out',
          clearProps: 'transform',
        },
        0,
      );
      if (img) {
        tl.fromTo(
          img,
          { scale: 1.05 },
          { scale: 1.0, duration: 0.9, ease: 'power3.out', clearProps: 'transform' },
          0,
        );
      }
      continue;
    }

    if (kind === 'lines') {
      const split = SplitText.create(el, { type: 'lines', mask: 'lines' });
      gsap.from(split.lines, {
        yPercent: 105,
        duration: 0.9,
        stagger: 0.1,
        ease: 'power4.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        onComplete: () => split.revert(),
      });
      continue;
    }

    if (kind === 'stagger') {
      const children = Array.from(el.children);
      if (children.length > 0) {
        gsap.fromTo(
          children,
          { opacity: 0, y: 24 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.075,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          },
        );
      }
      continue;
    }

    if (kind === 'why-stagger') {
      const children = Array.from(el.children);
      if (children.length > 0) {
        gsap.fromTo(
          children,
          { opacity: 0, y: 28 },
          {
            opacity: 1,
            y: 0,
            duration: 0.85,
            delay: 0.18,
            stagger: 0.085,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          },
        );
      }
    }
  }
}

function setupProcessTimeline(): void {
  const timelines = document.querySelectorAll<HTMLElement>('[data-process-timeline]');
  timelines.forEach((timeline) => {
    const spine = timeline.querySelector<HTMLElement>('[data-process-spine]');
    const steps = Array.from(timeline.querySelectorAll<HTMLElement>('[data-process-step]'));

    if (spine) {
      gsap.fromTo(
        spine,
        { scaleY: 0 },
        {
          scaleY: 1,
          transformOrigin: 'top center',
          ease: 'none',
          scrollTrigger: {
            trigger: timeline,
            start: 'top 72%',
            end: 'bottom 42%',
            scrub: 0.35,
          },
        },
      );
    }

    const setActiveStep = (activeIndex: number) => {
      steps.forEach((step, idx) => {
        step.classList.toggle('is-active', idx === activeIndex);
        step.classList.toggle('is-complete', idx < activeIndex);
      });
    };

    if (steps.length > 0) {
      setActiveStep(0);
      steps.forEach((step, idx) => {
        const inner = step.querySelector<HTMLElement>('.process__step-inner');
        if (inner) {
          gsap.fromTo(
            inner,
            { opacity: 0, y: 24 },
            {
              opacity: 1,
              y: 0,
              duration: 0.65,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: { trigger: step, start: 'top 88%', once: true },
            },
          );
        }

        ScrollTrigger.create({
          trigger: step,
          start: 'top 64%',
          end: 'bottom 44%',
          onEnter: () => setActiveStep(idx),
          onEnterBack: () => setActiveStep(idx),
        });
      });
    }
  });
}

function setupParallax(): void {
  const isDesktopPointer =
    window.matchMedia('(pointer: fine)').matches && window.innerWidth >= 1024;
  if (!isDesktopPointer) return;

  document.querySelectorAll<HTMLElement>('[data-parallax]').forEach((container) => {
    const img = container.querySelector<HTMLImageElement>('img');
    if (!img) return;
    gsap.set(img, { height: '118%', yPercent: -7 });
    gsap.to(img, {
      yPercent: 7,
      ease: 'none',
      scrollTrigger: {
        trigger: container,
        start: 'top bottom',
        end: 'bottom top',
        scrub: 0.35,
      },
    });
  });
}

function setupScenes(): void {
  document.querySelectorAll<HTMLElement>('[data-scene]').forEach((el) => {
    gsap.fromTo(
      el,
      { opacity: 0, y: 20 },
      {
        opacity: 1,
        y: 0,
        duration: 0.45,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: el,
          start: 'top 95%',
          once: true,
        },
      },
    );
  });
}

function scheduleFailSafeVisibility(): void {
  if (safetyTimerId !== null) {
    window.clearTimeout(safetyTimerId);
  }
  safetyTimerId = window.setTimeout(() => {
    const viewBottom = window.innerHeight + 60;
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= viewBottom) {
        revealImmediately(el);
      }
    });
    document.querySelectorAll<HTMLElement>('[data-division-plate]').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= viewBottom) {
        el.style.opacity = '1';
        el.style.transform = 'none';
      }
    });
    document.querySelectorAll<HTMLElement>('.process__step-inner').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top <= viewBottom) {
        el.style.opacity = '1';
        el.style.transform = 'none';
      }
    });
  }, 1000);
}

export function initPageMotion(): void {
  cleanupPageMotion();

  activeGsapContext = gsap.context(() => {
    setupHeaderScroll();
  });

  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    setupHeroMotion();
    setupExportShowcase(true);
    setupStatementScrub();
    setupDivisionsWipes();
    setupReveals();
    setupProcessTimeline();
    setupParallax();
    setupScenes();
    scheduleFailSafeVisibility();
  });

  mm.add('(prefers-reduced-motion: reduce)', () => {
    setupExportShowcase(false);
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      revealImmediately(el);
    });
    document.querySelectorAll<HTMLElement>('[data-division-plate]').forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    document.querySelectorAll<HTMLElement>('.process__step-inner').forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
    document.querySelectorAll<HTMLElement>('[data-process-spine]').forEach((el) => {
      el.style.transform = 'scaleY(1)';
    });
    document.querySelectorAll<HTMLElement>('[data-scene]').forEach((el) => {
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
  });

  activeMatchMedia = mm;
}

export function cleanupPageMotion(): void {
  if (safetyTimerId !== null) {
    window.clearTimeout(safetyTimerId);
    safetyTimerId = null;
  }
  extraCleanups.forEach((fn) => fn());
  extraCleanups = [];
  activeMatchMedia?.revert();
  activeMatchMedia = null;
  activeGsapContext?.revert();
  activeGsapContext = null;
  ScrollTrigger.getAll().forEach((st) => st.kill());
}
