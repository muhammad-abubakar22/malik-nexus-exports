import { geoEqualEarth, geoPath, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import type { CountryTradeNode, Division } from '../types/content';
import { pauseLenis, resumeLenis } from './lenis';

gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

interface RegionPayload {
  name: 'Asia' | 'Middle East' | 'Europe' | 'Africa' | 'Americas';
  anchor: [number, number];
}

interface MapPayload {
  mode: 'home' | 'network';
  geoUrl: string;
  hub: { name: string; coordinates: [number, number]; label: string };
  importCountries: CountryTradeNode[];
  exportCountries: CountryTradeNode[];
  importRegions: RegionPayload[];
  categoryMap: Record<string, { title: string; href: string }>;
}

interface ActiveTarget {
  name: string;
  regionLabel: string;
  roles: Array<Division | 'region'>;
  categorySlugs: string[];
  note?: string;
}

const REGION_CAMERA: Record<
  'All Regions' | 'Asia' | 'Middle East' | 'Europe' | 'Africa' | 'Americas',
  { lon: number; lat: number; scale: number }
> = {
  'All Regions': { lon: 42, lat: 12, scale: 1 },
  Asia: { lon: 98, lat: 20, scale: 2.05 },
  'Middle East': { lon: 48, lat: 28, scale: 2.55 },
  Europe: { lon: 14, lat: 51, scale: 2.45 },
  Africa: { lon: 20, lat: 4, scale: 1.85 },
  Americas: { lon: -78, lat: 22, scale: 1.55 },
};

const MIDDLE_EAST_EXCLUDED_FROM_EUROPE = new Set([
  '792',
  '364',
  '760',
  '400',
  '422',
  '376',
  '275',
  '368',
  '682',
]);

const topologyCache = new Map<string, Topology>();
let mapCleanups: Array<() => void> = [];
let mapScrollTriggers: ScrollTrigger[] = [];

function classifyContinentRegion(id: string, centroid: [number, number]): string | null {
  const [lon, lat] = centroid;
  if (Number.isNaN(lon) || Number.isNaN(lat)) return null;
  if (lon < -30) return 'Americas';
  if (lon >= -20 && lon <= 51 && lat >= -36 && lat <= 37 && !(lon > 32 && lat > 12)) {
    return 'Africa';
  }
  if (
    lon >= -25 &&
    lon <= 45 &&
    lat >= 36 &&
    lat <= 72 &&
    !MIDDLE_EAST_EXCLUDED_FROM_EUROPE.has(id)
  ) {
    return 'Europe';
  }
  return null;
}

function createQuadraticArc(
  start: [number, number],
  end: [number, number],
  liftRatio = 0.18,
): string {
  const [x1, y1] = start;
  const [x2, y2] = end;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return `M ${x1} ${y1} L ${x2} ${y2}`;

  // Lift arc upward/outward perpendicular to chord
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const cx = mx + nx * dist * liftRatio;
  const cy = my + ny * dist * liftRatio;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

async function fetchTopology(url: string): Promise<Topology> {
  const cached = topologyCache.get(url);
  if (cached) return cached;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch map topology: ${res.status}`);
  const data = (await res.json()) as Topology;
  topologyCache.set(url, data);
  return data;
}

export function cleanupMaps(): void {
  mapCleanups.forEach((fn) => fn());
  mapCleanups = [];
  mapScrollTriggers.forEach((st) => st.kill());
  mapScrollTriggers = [];
}

export function initMaps(): void {
  cleanupMaps();

  const roots = document.querySelectorAll<HTMLElement>('[data-trade-map]');
  if (roots.length === 0) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  roots.forEach((root) => {
    const payloadScript = root.querySelector<HTMLScriptElement>('[data-map-payload]');
    const svg = root.querySelector<SVGSVGElement>('[data-map-svg]');
    const viewport = root.querySelector<SVGGElement>('[data-map-viewport]');
    const stage = root.querySelector<HTMLElement>('[data-map-stage]');
    const pinFrame = root.querySelector<HTMLElement>('[data-map-pin]');
    const loadingEl = root.querySelector<HTMLElement>('[data-map-loading]');
    const tooltip = root.querySelector<HTMLElement>('[data-map-tooltip]');
    const tooltipName = root.querySelector<HTMLElement>('[data-map-tooltip-name]');
    const tooltipRoles = root.querySelector<HTMLElement>('[data-map-tooltip-roles]');
    const drawer = root.querySelector<HTMLElement>('[data-map-drawer]');
    const drawerScrim = root.querySelector<HTMLElement>('[data-map-drawer-scrim]');
    const drawerClose = root.querySelector<HTMLButtonElement>('[data-map-drawer-close]');
    const drawerEyebrow = root.querySelector<HTMLElement>('[data-map-drawer-eyebrow]');
    const drawerTitle = root.querySelector<HTMLElement>('[data-map-drawer-title]');
    const drawerRoles = root.querySelector<HTMLElement>('[data-map-drawer-roles]');
    const drawerNote = root.querySelector<HTMLElement>('[data-map-drawer-note]');
    const drawerProductsWrap = root.querySelector<HTMLElement>('[data-map-drawer-products-wrap]');
    const drawerProducts = root.querySelector<HTMLElement>('[data-map-drawer-products]');
    const drawerCta = root.querySelector<HTMLAnchorElement>('.map-drawer__cta');
    const drawerAdd = root.querySelector<HTMLButtonElement>('[data-map-drawer-add]');
    const liveStatus = root.querySelector<HTMLElement>('[data-map-live-status]');

    if (!payloadScript || !svg || !viewport || !stage) return;

    let payload: MapPayload;
    try {
      payload = JSON.parse(payloadScript.textContent ?? '{}') as MapPayload;
    } catch (_err) {
      return;
    }

    const viewBox = svg.viewBox.baseVal;
    const width = viewBox.width || 960;
    const height = viewBox.height || 520;

    // Camera state proxy
    const cam = { scale: 1, tx: 0, ty: 0 };
    const applyCamera = () => {
      viewport.setAttribute(
        'transform',
        `translate(${cam.tx.toFixed(2)}, ${cam.ty.toFixed(2)}) scale(${cam.scale.toFixed(4)})`,
      );
      if (payload.mode === 'network') {
        stage.dataset.pannable = cam.scale > 1.02 ? 'true' : 'false';
      }
    };

    const projection = geoEqualEarth().rotate([-42, 0]);
    const pathGenerator = geoPath(projection);

    const clampCamera = (tx: number, ty: number, scale: number) => {
      if (scale <= 1.001) return { tx: 0, ty: 0, scale: 1 };
      const minTx = width * (1 - scale);
      const minTy = height * (1 - scale);
      return {
        scale,
        tx: Math.min(0, Math.max(minTx, tx)),
        ty: Math.min(0, Math.max(minTy, ty)),
      };
    };

    const computeCameraForCoord = (lon: number, lat: number, targetScale: number) => {
      if (targetScale <= 1.001) return { tx: 0, ty: 0, scale: 1 };
      const projected = projection([lon, lat]);
      if (!projected) return { tx: 0, ty: 0, scale: 1 };
      const rawTx = width / 2 - projected[0] * targetScale;
      const rawTy = height / 2 - projected[1] * targetScale;
      return clampCamera(rawTx, rawTy, targetScale);
    };

    const animateCameraTo = (lon: number, lat: number, targetScale: number, duration = 1.1) => {
      const target = computeCameraForCoord(lon, lat, targetScale);
      if (reducedMotion) {
        cam.scale = target.scale;
        cam.tx = target.tx;
        cam.ty = target.ty;
        applyCamera();
        return;
      }
      gsap.to(cam, {
        scale: target.scale,
        tx: target.tx,
        ty: target.ty,
        duration,
        ease: 'power2.inOut',
        onUpdate: applyCamera,
      });
    };

    // Merge country lookup by ISO numeric id
    const countryMap = new Map<string, CountryTradeNode>();
    payload.importCountries.forEach((c) => countryMap.set(c.id, { ...c, roles: [...c.roles] }));
    payload.exportCountries.forEach((c) => {
      const existing = countryMap.get(c.id);
      if (existing) {
        if (!existing.roles.includes('export')) existing.roles.push('export');
      } else {
        countryMap.set(c.id, { ...c, roles: [...c.roles] });
      }
    });

    // Tooltip helpers
    const showTooltip = (name: string, roles: Array<Division | 'region'>, x: number, y: number) => {
      if (!tooltip || !tooltipName || !tooltipRoles) return;
      tooltipName.textContent = name;
      tooltipRoles.innerHTML = '';
      roles.forEach((role) => {
        const badge = document.createElement('span');
        badge.textContent =
          role === 'import' ? 'Import source' : role === 'export' ? 'Export market' : 'Import region';
        tooltipRoles.appendChild(badge);
      });
      tooltip.hidden = false;
      const pad = 16;
      const maxX = window.innerWidth - 220;
      const posX = Math.min(maxX, Math.max(pad, x + 14));
      const posY = Math.max(pad, y - 48);
      tooltip.style.transform = `translate3d(${posX}px, ${posY}px, 0)`;
    };

    const hideTooltip = () => {
      if (!tooltip) return;
      tooltip.hidden = true;
      tooltip.style.transform = 'translate3d(-9999px, -9999px, 0)';
    };

    // Drawer helpers
    let lastFocusedBeforeDrawer: HTMLElement | null = null;

    const openDrawer = (target: ActiveTarget, triggerEl?: HTMLElement | null) => {
      if (!drawer || !drawerTitle || !drawerEyebrow || !drawerRoles) return;
      lastFocusedBeforeDrawer =
        triggerEl ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);

      drawerEyebrow.textContent = target.regionLabel.toUpperCase();
      drawerTitle.textContent = target.name;

      drawerRoles.innerHTML = '';
      target.roles.forEach((role) => {
        const badge = document.createElement('span');
        badge.textContent =
          role === 'import' ? 'Import source' : role === 'export' ? 'Export market' : 'Import corridor';
        drawerRoles.appendChild(badge);
      });

      if (drawerNote) {
        if (target.note) {
          drawerNote.textContent = target.note;
          drawerNote.hidden = false;
        } else {
          drawerNote.hidden = true;
        }
      }

      if (drawerProductsWrap && drawerProducts) {
        drawerProducts.innerHTML = '';
        if (target.categorySlugs.length > 0) {
          target.categorySlugs.forEach((slug) => {
            const info = payload.categoryMap[slug];
            if (!info) return;
            const link = document.createElement('a');
            link.href = info.href;
            link.textContent = info.title;
            drawerProducts.appendChild(link);
          });
          drawerProductsWrap.hidden = drawerProducts.children.length === 0;
        } else {
          drawerProductsWrap.hidden = true;
        }
      }

      if (drawerCta) {
        const dir = target.roles.includes('export') && !target.roles.includes('import') ? 'export' : 'import';
        drawerCta.href = `/contact?type=${dir}&country=${encodeURIComponent(target.name)}`;
        const labelNodes = drawerCta.querySelectorAll('.split-roll__primary, .split-roll__clone');
        labelNodes.forEach((n) => {
          n.textContent = `Inquire about ${target.name}`;
        });
      }

      if (drawerAdd) {
        const dir = target.roles.includes('export') && !target.roles.includes('import') ? 'export' : 'import';
        const slug = target.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        drawerAdd.dataset.itemId = `market-${slug}`;
        drawerAdd.dataset.itemLabel = `${target.name} (${dir === 'export' ? 'Export market' : 'Import source'})`;
        drawerAdd.dataset.country = target.name;
        drawerAdd.dataset.division = dir;
      }

      drawer.dataset.open = 'true';
      drawer.setAttribute('aria-hidden', 'false');
      if (liveStatus) {
        liveStatus.textContent = `Opened trade details for ${target.name}.`;
      }
      pauseLenis();
      window.setTimeout(() => drawerClose?.focus(), 60);
    };

    const closeDrawer = () => {
      if (!drawer || drawer.dataset.open !== 'true') return;
      drawer.dataset.open = 'false';
      drawer.setAttribute('aria-hidden', 'true');
      resumeLenis();
      if (lastFocusedBeforeDrawer && document.contains(lastFocusedBeforeDrawer)) {
        lastFocusedBeforeDrawer.focus();
      }
      lastFocusedBeforeDrawer = null;
    };

    const onDrawerCloseClick = () => closeDrawer();
    drawerClose?.addEventListener('click', onDrawerCloseClick);
    drawerScrim?.addEventListener('click', onDrawerCloseClick);

    const onKeyDown = (event: KeyboardEvent) => {
      if (!drawer || drawer.dataset.open !== 'true') return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.key === 'Tab') {
        const focusables = Array.from(
          drawer.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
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
    };
    document.addEventListener('keydown', onKeyDown);

    mapCleanups.push(() => {
      drawerClose?.removeEventListener('click', onDrawerCloseClick);
      drawerScrim?.removeEventListener('click', onDrawerCloseClick);
      document.removeEventListener('keydown', onKeyDown);
    });

    // Dynamic element collections populated when topology renders
    const countryPaths: Array<{ el: SVGPathElement; roles: Division[] }> = [];
    const markerGroups: Array<{ el: SVGGElement; roles: Array<Division | 'region'> }> = [];
    const importArcEls: SVGPathElement[] = [];
    const exportArcEls: SVGPathElement[] = [];
    let activeFilter: 'all' | 'import' | 'export' = 'all';
    let scrollImportOpacity = 1;
    let scrollExportOpacity = 1;
    let isRendered = false;

    const applyFilterVisuals = () => {
      countryPaths.forEach(({ el, roles }) => {
        const matches = activeFilter === 'all' || roles.includes(activeFilter);
        el.classList.toggle('map-country--dimmed', !matches);
      });
      markerGroups.forEach(({ el, roles }) => {
        const matches =
          activeFilter === 'all' ||
          roles.includes(activeFilter) ||
          (activeFilter === 'import' && roles.includes('region'));
        el.style.opacity = matches ? '1' : '0.22';
      });
      importArcEls.forEach((arc) => {
        const filterOp = activeFilter === 'export' ? 0.14 : 1;
        arc.style.opacity = String(Math.min(filterOp, scrollImportOpacity));
      });
      exportArcEls.forEach((arc) => {
        const filterOp = activeFilter === 'import' ? 0.14 : 1;
        arc.style.opacity = String(Math.min(filterOp, scrollExportOpacity));
      });
    };

    // Controls: Filter chips & Region pills
    const filterBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-map-filter]'));
    filterBtns.forEach((btn) => {
      const onClick = () => {
        const next = (btn.dataset.mapFilter ?? 'all') as 'all' | 'import' | 'export';
        activeFilter = next;
        filterBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        applyFilterVisuals();
      };
      btn.addEventListener('click', onClick);
      mapCleanups.push(() => btn.removeEventListener('click', onClick));
    });

    const regionBtns = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-map-region]'));
    regionBtns.forEach((btn) => {
      const onClick = () => {
        const regionKey = (btn.dataset.mapRegion ?? 'All Regions') as keyof typeof REGION_CAMERA;
        regionBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        const cfg = REGION_CAMERA[regionKey] ?? REGION_CAMERA['All Regions'];
        animateCameraTo(cfg.lon, cfg.lat, cfg.scale, 1.1);
      };
      btn.addEventListener('click', onClick);
      mapCleanups.push(() => btn.removeEventListener('click', onClick));
    });

    // Zoom & Drag-to-Pan on /network
    if (payload.mode === 'network') {
      const zoomInBtn = root.querySelector<HTMLButtonElement>('[data-map-zoom-in]');
      const zoomOutBtn = root.querySelector<HTMLButtonElement>('[data-map-zoom-out]');
      const zoomResetBtn = root.querySelector<HTMLButtonElement>('[data-map-zoom-reset]');

      const setScaleAroundCenter = (nextScale: number) => {
        const clampedScale = Math.min(4, Math.max(1, nextScale));
        if (clampedScale <= 1.01) {
          animateCameraTo(42, 12, 1, 0.55);
          return;
        }
        const ratio = clampedScale / cam.scale;
        const centerX = width / 2;
        const centerY = height / 2;
        const rawTx = centerX - (centerX - cam.tx) * ratio;
        const rawTy = centerY - (centerY - cam.ty) * ratio;
        const target = clampCamera(rawTx, rawTy, clampedScale);
        if (reducedMotion) {
          cam.scale = target.scale;
          cam.tx = target.tx;
          cam.ty = target.ty;
          applyCamera();
        } else {
          gsap.to(cam, {
            scale: target.scale,
            tx: target.tx,
            ty: target.ty,
            duration: 0.45,
            ease: 'power2.out',
            onUpdate: applyCamera,
          });
        }
      };

      const onZoomIn = () => setScaleAroundCenter(cam.scale * 1.45);
      const onZoomOut = () => setScaleAroundCenter(cam.scale / 1.45);
      const onZoomReset = () => animateCameraTo(42, 12, 1, 0.65);

      zoomInBtn?.addEventListener('click', onZoomIn);
      zoomOutBtn?.addEventListener('click', onZoomOut);
      zoomResetBtn?.addEventListener('click', onZoomReset);
      mapCleanups.push(() => {
        zoomInBtn?.removeEventListener('click', onZoomIn);
        zoomOutBtn?.removeEventListener('click', onZoomOut);
        zoomResetBtn?.removeEventListener('click', onZoomReset);
      });

      // Drag-to-pan only when zoomed (never traps mouse wheel)
      let dragging = false;
      let startClientX = 0;
      let startClientY = 0;
      let startTx = 0;
      let startTy = 0;

      const onPointerDown = (e: PointerEvent) => {
        if (cam.scale <= 1.02 || e.button !== 0) return;
        const targetEl = e.target as Element | null;
        if (targetEl?.closest('.map-country--active, .map-marker-group')) return;
        dragging = true;
        stage.dataset.panning = 'true';
        startClientX = e.clientX;
        startClientY = e.clientY;
        startTx = cam.tx;
        startTy = cam.ty;
        stage.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const rect = svg.getBoundingClientRect();
        const scaleX = width / Math.max(1, rect.width);
        const scaleY = height / Math.max(1, rect.height);
        const next = clampCamera(
          startTx + (e.clientX - startClientX) * scaleX,
          startTy + (e.clientY - startClientY) * scaleY,
          cam.scale,
        );
        cam.tx = next.tx;
        cam.ty = next.ty;
        applyCamera();
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        stage.dataset.panning = 'false';
        if (stage.hasPointerCapture(e.pointerId)) {
          stage.releasePointerCapture(e.pointerId);
        }
      };

      stage.addEventListener('pointerdown', onPointerDown);
      stage.addEventListener('pointermove', onPointerMove);
      stage.addEventListener('pointerup', onPointerUp);
      stage.addEventListener('pointercancel', onPointerUp);
      mapCleanups.push(() => {
        stage.removeEventListener('pointerdown', onPointerDown);
        stage.removeEventListener('pointermove', onPointerMove);
        stage.removeEventListener('pointerup', onPointerUp);
        stage.removeEventListener('pointercancel', onPointerUp);
      });
    }

    // Animate arcs with DrawSVGPlugin once rendered
    const playArcEntry = (arcs: SVGPathElement[], staggerSec = 0.09) => {
      if (arcs.length === 0 || reducedMotion) return;
      gsap.fromTo(
        arcs,
        { drawSVG: '0% 0%' },
        {
          drawSVG: '0% 100%',
          duration: 0.9,
          stagger: staggerSec,
          ease: 'power2.out',
          onComplete: () => {
            arcs.forEach((arc, i) => {
              arc.style.setProperty('--arc-dur', `${7 + (i % 3)}s`);
              arc.classList.add('map-arc--flow');
            });
          },
        },
      );
    };

    // Render SVG map once TopoJSON arrives
    const renderTopology = (topology: Topology) => {
      if (isRendered) return;
      isRendered = true;

      const objects = topology.objects as { countries: GeometryCollection };
      const geo = feature(topology, objects.countries) as FeatureCollection<Geometry>;
      const landFeatures: Feature<Geometry>[] = geo.features.filter(
        (f) => String(f.id) !== '010',
      );
      const filteredCollection: FeatureCollection<Geometry> = {
        type: 'FeatureCollection',
        features: landFeatures,
      };

      projection.fitExtent(
        [
          [18, 22],
          [width - 18, height - 18],
        ],
        filteredCollection,
      );

      const svgNS = 'http://www.w3.org/2000/svg';
      const countriesLayer = document.createElementNS(svgNS, 'g');
      const arcsLayer = document.createElementNS(svgNS, 'g');
      const markersLayer = document.createElementNS(svgNS, 'g');
      const hubLayer = document.createElementNS(svgNS, 'g');

      landFeatures.forEach((feat) => {
        const id = String(feat.id ?? '');
        const d = pathGenerator(feat);
        if (!d) return;

        const pathEl = document.createElementNS(svgNS, 'path');
        pathEl.setAttribute('d', d);

        const activeNode = countryMap.get(id);
        if (activeNode) {
          pathEl.setAttribute('class', 'map-country map-country--active');
          pathEl.setAttribute('tabindex', '0');
          pathEl.setAttribute('role', 'button');
          pathEl.setAttribute(
            'aria-label',
            `${activeNode.name} — ${activeNode.roles.join(' and ')} market`,
          );

          const targetInfo: ActiveTarget = {
            name: activeNode.name,
            regionLabel: `${activeNode.region} · ${activeNode.roles.includes('import') ? 'Import source' : 'Export market'}`,
            roles: activeNode.roles,
            categorySlugs: activeNode.categorySlugs ?? [],
            note: activeNode.note,
          };

          pathEl.addEventListener('pointerenter', (e) => {
            pathEl.classList.add('is-hovered');
            showTooltip(activeNode.name, activeNode.roles, e.clientX, e.clientY);
          });
          pathEl.addEventListener('pointermove', (e) => {
            showTooltip(activeNode.name, activeNode.roles, e.clientX, e.clientY);
          });
          pathEl.addEventListener('pointerleave', () => {
            pathEl.classList.remove('is-hovered');
            hideTooltip();
          });
          pathEl.addEventListener('click', () => {
            hideTooltip();
            openDrawer(targetInfo, pathEl as unknown as HTMLElement);
          });
          pathEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDrawer(targetInfo, pathEl as unknown as HTMLElement);
            }
          });

          countryPaths.push({ el: pathEl, roles: activeNode.roles });
        } else {
          const centroid = geoCentroid(feat);
          const cont = classifyContinentRegion(id, centroid);
          pathEl.setAttribute(
            'class',
            cont ? 'map-country map-country--region' : 'map-country',
          );
        }

        countriesLayer.appendChild(pathEl);
      });

      // Karachi Hub projection
      const hubPt = projection(payload.hub.coordinates);
      if (hubPt) {
        let arcCount = 0;
        const maxArcs = 14;

        // Inward import arcs (Country -> Karachi)
        payload.importCountries.forEach((node) => {
          if (arcCount >= maxArcs) return;
          const pt = projection(node.anchor);
          if (!pt) return;
          arcCount++;
          const arcEl = document.createElementNS(svgNS, 'path');
          arcEl.setAttribute('d', createQuadraticArc(pt, hubPt, 0.18));
          arcEl.setAttribute('class', 'map-arc map-arc--import');
          arcsLayer.appendChild(arcEl);
          importArcEls.push(arcEl);
        });

        // Inward regional arcs (Europe, Africa, Americas -> Karachi)
        payload.importRegions.forEach((region) => {
          if (arcCount >= maxArcs) return;
          const pt = projection(region.anchor);
          if (!pt) return;
          arcCount++;
          const arcEl = document.createElementNS(svgNS, 'path');
          arcEl.setAttribute('d', createQuadraticArc(pt, hubPt, 0.18));
          arcEl.setAttribute('class', 'map-arc map-arc--import');
          arcsLayer.appendChild(arcEl);
          importArcEls.push(arcEl);
        });

        // Outward export arcs (Karachi -> confirmed exportCountries)
        payload.exportCountries.forEach((node) => {
          if (arcCount >= maxArcs) return;
          const pt = projection(node.anchor);
          if (!pt) return;
          arcCount++;
          const arcEl = document.createElementNS(svgNS, 'path');
          arcEl.setAttribute('d', createQuadraticArc(hubPt, pt, 0.18));
          arcEl.setAttribute('class', 'map-arc map-arc--export');
          arcsLayer.appendChild(arcEl);
          exportArcEls.push(arcEl);
        });

        // Micro-country 16px interactive hit markers (Sri Lanka, UAE, Malaysia)
        payload.importCountries
          .filter((c) => c.isMicroCountry)
          .forEach((node) => {
            const pt = projection(node.anchor);
            if (!pt) return;

            const g = document.createElementNS(svgNS, 'g');
            g.setAttribute('class', 'map-marker-group');
            g.setAttribute('tabindex', '0');
            g.setAttribute('role', 'button');
            g.setAttribute('aria-label', `${node.name} — micro-country market marker`);

            const hit = document.createElementNS(svgNS, 'circle');
            hit.setAttribute('cx', pt[0].toFixed(2));
            hit.setAttribute('cy', pt[1].toFixed(2));
            hit.setAttribute('r', '16');
            hit.setAttribute('fill', 'transparent');

            const ring = document.createElementNS(svgNS, 'circle');
            ring.setAttribute('cx', pt[0].toFixed(2));
            ring.setAttribute('cy', pt[1].toFixed(2));
            ring.setAttribute('r', '4');
            ring.setAttribute('class', 'map-marker-ring');

            const targetInfo: ActiveTarget = {
              name: node.name,
              regionLabel: `${node.region} · Import source`,
              roles: node.roles,
              categorySlugs: node.categorySlugs ?? [],
              note: node.note,
            };

            g.addEventListener('pointerenter', (e) => {
              showTooltip(node.name, node.roles, e.clientX, e.clientY);
            });
            g.addEventListener('pointermove', (e) => {
              showTooltip(node.name, node.roles, e.clientX, e.clientY);
            });
            g.addEventListener('pointerleave', hideTooltip);
            g.addEventListener('click', () => {
              hideTooltip();
              openDrawer(targetInfo, g as unknown as HTMLElement);
            });
            g.addEventListener('keydown', (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openDrawer(targetInfo, g as unknown as HTMLElement);
              }
            });

            g.appendChild(hit);
            g.appendChild(ring);
            markersLayer.appendChild(g);
            markerGroups.push({ el: g, roles: node.roles });
          });

        // Region markers (Europe, Africa, Americas)
        payload.importRegions.forEach((region) => {
          const pt = projection(region.anchor);
          if (!pt) return;

          const g = document.createElementNS(svgNS, 'g');
          g.setAttribute('class', 'map-marker-group');
          g.setAttribute('tabindex', '0');
          g.setAttribute('role', 'button');
          g.setAttribute('aria-label', `${region.name} — import sourcing region`);

          const hit = document.createElementNS(svgNS, 'circle');
          hit.setAttribute('cx', pt[0].toFixed(2));
          hit.setAttribute('cy', pt[1].toFixed(2));
          hit.setAttribute('r', '16');
          hit.setAttribute('fill', 'transparent');

          const ring = document.createElementNS(svgNS, 'circle');
          ring.setAttribute('cx', pt[0].toFixed(2));
          ring.setAttribute('cy', pt[1].toFixed(2));
          ring.setAttribute('r', '4');
          ring.setAttribute('class', 'map-marker-ring');

          const label = document.createElementNS(svgNS, 'text');
          label.setAttribute('x', (pt[0] + 8).toFixed(2));
          label.setAttribute('y', (pt[1] + 3).toFixed(2));
          label.setAttribute('class', 'map-region-label');
          label.textContent = region.name.toUpperCase();

          const targetInfo: ActiveTarget = {
            name: region.name,
            regionLabel: 'Regional Import Corridor',
            roles: ['region'],
            categorySlugs: [],
            note: `Malik Nexus Exports sources industrial, medical, and commercial products from verified suppliers across ${region.name}.`,
          };

          g.addEventListener('pointerenter', (e) => {
            showTooltip(region.name, ['region'], e.clientX, e.clientY);
          });
          g.addEventListener('pointermove', (e) => {
            showTooltip(region.name, ['region'], e.clientX, e.clientY);
          });
          g.addEventListener('pointerleave', hideTooltip);
          g.addEventListener('click', () => {
            hideTooltip();
            openDrawer(targetInfo, g as unknown as HTMLElement);
          });
          g.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDrawer(targetInfo, g as unknown as HTMLElement);
            }
          });

          g.appendChild(hit);
          g.appendChild(ring);
          g.appendChild(label);
          markersLayer.appendChild(g);
          markerGroups.push({ el: g, roles: ['region'] });
        });

        // Karachi Hub dot + pulse ring + KARACHI label
        const pulse = document.createElementNS(svgNS, 'circle');
        pulse.setAttribute('cx', hubPt[0].toFixed(2));
        pulse.setAttribute('cy', hubPt[1].toFixed(2));
        pulse.setAttribute('r', '6');
        pulse.setAttribute('class', 'map-hub-pulse');

        const dot = document.createElementNS(svgNS, 'circle');
        dot.setAttribute('cx', hubPt[0].toFixed(2));
        dot.setAttribute('cy', hubPt[1].toFixed(2));
        dot.setAttribute('r', '3.5');
        dot.setAttribute('fill', '#E6B964');

        const hubText = document.createElementNS(svgNS, 'text');
        hubText.setAttribute('x', (hubPt[0] - 20).toFixed(2));
        hubText.setAttribute('y', (hubPt[1] + 15).toFixed(2));
        hubText.setAttribute('class', 'map-hub-label');
        hubText.textContent = 'KARACHI';

        hubLayer.appendChild(pulse);
        hubLayer.appendChild(dot);
        hubLayer.appendChild(hubText);
      }

      viewport.replaceChildren(countriesLayer, arcsLayer, markersLayer, hubLayer);
      if (loadingEl) loadingEl.hidden = true;

      applyFilterVisuals();

      if (payload.mode === 'network' || reducedMotion) {
        playArcEntry([...importArcEls, ...exportArcEls], 0.06);
        if (reducedMotion) {
          [...importArcEls, ...exportArcEls].forEach((a) => {
            a.style.opacity = '1';
          });
        }
      } else {
        // On home scroll choreography, ensure arcs start hidden until phase 18% draws them
        importArcEls.forEach((a) => gsap.set(a, { drawSVG: '0% 0%' }));
        exportArcEls.forEach((a) => gsap.set(a, { drawSVG: '0% 0%' }));
      }
    };

    let homePinTrigger: ScrollTrigger | null = null;
    let homeImportDrawn = false;
    let homeExportDrawn = false;

    // Homepage 260vh desktop / 190vh mobile pinned scroll choreography
    if (payload.mode === 'home' && !reducedMotion && pinFrame) {
      const importPhaseEl = root.querySelector<HTMLElement>('[data-map-phase="import"]');
      const exportPhaseEl = root.querySelector<HTMLElement>('[data-map-phase="export"]');
      const hintEl = root.querySelector<HTMLElement>('[data-map-hint]');

      const isDesktop = window.innerWidth >= 1024;
      const pinMult = isDesktop ? 0.9 : 0.5;
      let lastVisualState = '';

      homePinTrigger = ScrollTrigger.create({
        trigger: root,
        pin: pinFrame,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * pinMult)}`,
        pinSpacing: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          const p = self.progress;

          // 0-18%: ease camera from 2.8x Karachi focus to 1.0x world view
          if (p <= 0.18) {
            const t = p / 0.18;
            const easedScale = 2.8 - (2.8 - 1) * t;
            const nextCam = computeCameraForCoord(
              payload.hub.coordinates[0],
              payload.hub.coordinates[1],
              easedScale,
            );
            cam.scale = nextCam.scale;
            cam.tx = nextCam.tx;
            cam.ty = nextCam.ty;
            applyCamera();
          } else if (cam.scale > 1.05 && p < 0.25) {
            cam.scale = 1;
            cam.tx = 0;
            cam.ty = 0;
            applyCamera();
          }

          let phaseKey = 'init';
          // 18-52%: Import Sources active + draw import arcs
          if (p >= 0.18 && p < 0.52) {
            phaseKey = 'import';
            importPhaseEl?.classList.add('is-active');
            exportPhaseEl?.classList.remove('is-active');
            scrollImportOpacity = 1;
            scrollExportOpacity = 0.2;
            if (!homeImportDrawn && isRendered) {
              homeImportDrawn = true;
              playArcEntry(importArcEls, 0.09);
            }
          } else if (p >= 0.52 && p < 0.8) {
            // 52-80%: Export Markets active + dim import arcs to 18%
            phaseKey = 'export';
            importPhaseEl?.classList.remove('is-active');
            exportPhaseEl?.classList.add('is-active');
            scrollImportOpacity = 0.18;
            scrollExportOpacity = 1;
            if (!homeExportDrawn && isRendered && exportArcEls.length > 0) {
              homeExportDrawn = true;
              playArcEntry(exportArcEls, 0.09);
            }
          } else if (p >= 0.8) {
            // 80-100%: Balanced view holds, hint highlighted
            phaseKey = 'balanced';
            importPhaseEl?.classList.add('is-active');
            exportPhaseEl?.classList.add('is-active');
            scrollImportOpacity = 0.85;
            scrollExportOpacity = 1;
            if (hintEl) hintEl.style.opacity = '1';
          }

          if (isRendered && phaseKey !== lastVisualState) {
            lastVisualState = phaseKey;
            applyFilterVisuals();
          }
        },
      });

      mapScrollTriggers.push(homePinTrigger);
    }

    // Preload topology as soon as browser is idle (or when near viewport) so it's ready before scrolling
    let topoStarted = false;
    const startTopologyLoad = () => {
      if (topoStarted) return;
      topoStarted = true;
      observer.disconnect();
      fetchTopology(payload.geoUrl)
        .then((topo) => {
          renderTopology(topo);
          if (
            payload.mode === 'home' &&
            !reducedMotion &&
            homePinTrigger &&
            homePinTrigger.progress >= 0.18 &&
            !homeImportDrawn
          ) {
            homeImportDrawn = true;
            playArcEntry(importArcEls, 0.09);
          }
        })
        .catch(() => {
          if (loadingEl) {
            loadingEl.textContent = 'Map topology unavailable.';
          }
        });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          startTopologyLoad();
        }
      },
      { rootMargin: '150% 0px' },
    );

    observer.observe(root);
    const idleTimer = window.setTimeout(startTopologyLoad, 300);
    mapCleanups.push(() => {
      window.clearTimeout(idleTimer);
      observer.disconnect();
    });
  });
}
