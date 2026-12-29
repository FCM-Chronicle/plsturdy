import { type ReactNode, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { TabKey } from '../../types';

export const TAB_ORDER: readonly TabKey[] = ['today', 'plan', 'battle', 'inventory', 'stats'];

// Deliberate gesture thresholds so swipes never fire accidentally
const DEADZONE_X = 22; // px before locking into horizontal drag
const VERTICAL_ABORT_Y = 14; // px vertical travel that aborts horizontal swipe
const DIRECTION_RATIO = 1.8; // |dx| must exceed |dy| * ratio to lock
const DRAG_RESISTANCE = 0.9; // slight weight during normal drag
const EDGE_RESISTANCE = 0.14; // strong rubber-band resistance at first/last tab
const EDGE_MAX_PX = 24;
const COMMIT_RATIO = 0.4; // 40% of container width
const COMMIT_MIN_PX = 125;
const COMMIT_MAX_PX = 200;
const FLICK_MIN_PX = 90; // fast flick still requires meaningful travel
const FLICK_MIN_VELOCITY = 0.72; // px/ms
const REVERSAL_KEEP_RATIO = 0.55; // pulling back cancels unless past 55% width
const SETTLE_COMMIT_MS = 220;
const SETTLE_CANCEL_MS = 200;
const SETTLE_EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const IGNORE_SELECTOR =
  'input, textarea, select, [contenteditable="true"], [data-no-swipe], [data-glass]';

interface SwipeableTabPagerProps {
  activeTab: TabKey;
  onChangeTab: (tab: TabKey) => void;
  renderTab: (tab: TabKey, isActive: boolean) => ReactNode;
}

interface VelocitySample {
  t: number;
  x: number;
}

interface DragState {
  phase: 'idle' | 'tracking' | 'dragging' | 'settling';
  pointerId: number;
  startX: number;
  startY: number;
  lockOffsetX: number;
  activeIdx: number;
  dir: -1 | 0 | 1;
  width: number;
  scrollY: number;
  visualX: number;
  samples: VelocitySample[];
  rafId: number;
  settleTimer: number;
}

function hasHorizontalScrollableAncestor(target: HTMLElement, boundary: HTMLElement): boolean {
  let el: HTMLElement | null = target;
  while (el && el !== boundary) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const overflowX = window.getComputedStyle(el).overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

function computeVelocity(samples: VelocitySample[]): number {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const cutoff = last.t - 100;
  let first = samples[0];
  for (let i = samples.length - 2; i >= 0; i--) {
    first = samples[i];
    if (first.t <= cutoff) break;
  }
  const dt = last.t - first.t;
  if (dt < 8) return 0;
  return (last.x - first.x) / dt;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

export function SwipeableTabPager({
  activeTab,
  onChangeTab,
  renderTab,
}: SwipeableTabPagerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const paneRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null, null]);
  const activeTabRef = useRef<TabKey>(activeTab);
  activeTabRef.current = activeTab;
  const onChangeTabRef = useRef(onChangeTab);
  onChangeTabRef.current = onChangeTab;
  const suppressClickUntilRef = useRef(0);
  const didMountRef = useRef(false);

  const [mountedTabs, setMountedTabs] = useState<Record<TabKey, boolean>>(() => ({
    today: activeTab === 'today',
    plan: activeTab === 'plan',
    battle: activeTab === 'battle',
    inventory: activeTab === 'inventory',
    stats: activeTab === 'stats',
  }));
  const mountedTabsRef = useRef(mountedTabs);
  mountedTabsRef.current = mountedTabs;

  // Ensure activeTab is always marked mounted (e.g., if switched programmatically)
  useEffect(() => {
    setMountedTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
  }, [activeTab]);

  // Pre-mount remaining panes during idle time so the first swipe has zero mount lag
  useEffect(() => {
    const mountAll = () => {
      setMountedTabs((prev) => {
        if (prev.today && prev.plan && prev.battle && prev.inventory && prev.stats) return prev;
        return { today: true, plan: true, battle: true, inventory: true, stats: true };
      });
    };

    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(mountAll, { timeout: 1200 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(mountAll, 400);
    return () => window.clearTimeout(timer);
  }, []);

  const dragRef = useRef<DragState>({
    phase: 'idle',
    pointerId: -1,
    startX: 0,
    startY: 0,
    lockOffsetX: 0,
    activeIdx: TAB_ORDER.indexOf(activeTab),
    dir: 0,
    width: 0,
    scrollY: 0,
    visualX: 0,
    samples: [],
    rafId: 0,
    settleTimer: 0,
  });

  const resetPaneStyles = (idx: number) => {
    const el = paneRefs.current[idx];
    if (!el) return;
    el.style.transform = '';
    el.style.transition = '';
    el.style.willChange = '';
    el.style.visibility = '';
    el.style.top = '';
  };

  const cleanupAllStyles = () => {
    const container = containerRef.current;
    if (container) {
      container.removeAttribute('data-glass-ignore');
      container.style.userSelect = '';
      (container.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect = '';
    }
    for (let i = 0; i < TAB_ORDER.length; i++) {
      resetPaneStyles(i);
    }
  };

  // Cancel any in-flight drag/animation if activeTab changes externally
  useEffect(() => {
    const state = dragRef.current;
    const newIdx = TAB_ORDER.indexOf(activeTab);
    if (state.phase === 'settling' || state.phase === 'dragging') {
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }
      if (state.settleTimer) {
        window.clearTimeout(state.settleTimer);
        state.settleTimer = 0;
      }
      cleanupAllStyles();
      state.phase = 'idle';
      state.dir = 0;
      state.visualX = 0;
      state.pointerId = -1;
    }
    state.activeIdx = newIdx;
    // 탭 버튼 클릭 등으로 전환 시에도 이전 탭의 스크롤 위치가 남지 않도록 맨 위로 복귀
    if (didMountRef.current) {
      if (window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      }
    } else {
      didMountRef.current = true;
    }
  }, [activeTab]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const showNeighbor = (neighborIdx: number, dir: -1 | 1, width: number, scrollY: number, visualX: number) => {
      const el = paneRefs.current[neighborIdx];
      if (!el) return;
      el.style.transition = 'none';
      el.style.willChange = 'transform';
      el.style.visibility = 'visible';
      el.style.top = scrollY > 0 ? `${scrollY}px` : '0px';
      el.style.transform = `translate3d(${dir * width + visualX}px, 0, 0)`;
    };

    const paintFrame = () => {
      const state = dragRef.current;
      state.rafId = 0;
      if (state.phase !== 'dragging') return;

      const activeEl = paneRefs.current[state.activeIdx];
      if (activeEl) {
        activeEl.style.transform = `translate3d(${state.visualX}px, 0, 0)`;
      }

      if (state.dir !== 0) {
        const neighborIdx = state.activeIdx + state.dir;
        const neighborEl = paneRefs.current[neighborIdx];
        if (neighborEl && neighborEl.style.visibility === 'visible') {
          neighborEl.style.transform = `translate3d(${state.dir * state.width + state.visualX}px, 0, 0)`;
        }
      }
    };

    const finishSettle = (commit: boolean, nextIdx: number, scrollY: number) => {
      const state = dragRef.current;
      if (state.settleTimer) {
        window.clearTimeout(state.settleTimer);
        state.settleTimer = 0;
      }
      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }

      if (commit) {
        const nextKey = TAB_ORDER[nextIdx];
        // Swap React state + inline styles + scroll position atomically before paint
        flushSync(() => {
          onChangeTabRef.current(nextKey);
        });
        cleanupAllStyles();
        if (scrollY > 0) {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        }
        state.activeIdx = nextIdx;
      } else {
        cleanupAllStyles();
      }

      state.phase = 'idle';
      state.dir = 0;
      state.visualX = 0;
      state.pointerId = -1;
      state.samples = [];
    };

    const onPointerDown = (e: PointerEvent) => {
      const state = dragRef.current;
      if (state.phase === 'settling') return;
      if (!e.isPrimary) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(IGNORE_SELECTOR)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (hasHorizontalScrollableAncestor(target, container)) return;

      state.phase = 'tracking';
      state.pointerId = e.pointerId;
      state.startX = e.clientX;
      state.startY = e.clientY;
      state.lockOffsetX = 0;
      state.activeIdx = TAB_ORDER.indexOf(activeTabRef.current);
      state.dir = 0;
      state.visualX = 0;
      state.samples = [];
    };

    const onPointerMove = (e: PointerEvent) => {
      const state = dragRef.current;
      if (e.pointerId !== state.pointerId) return;
      if (state.phase !== 'tracking' && state.phase !== 'dragging') return;

      const rawDx = e.clientX - state.startX;
      const rawDy = e.clientY - state.startY;
      const absDx = Math.abs(rawDx);
      const absDy = Math.abs(rawDy);

      if (state.phase === 'tracking') {
        if (absDy >= VERTICAL_ABORT_Y && absDy >= absDx * 0.9) {
          state.phase = 'idle';
          state.pointerId = -1;
          return;
        }

        if (absDx >= DEADZONE_X && absDx > absDy * DIRECTION_RATIO) {
          state.phase = 'dragging';
          state.lockOffsetX = rawDx > 0 ? DEADZONE_X : -DEADZONE_X;
          state.width = container.getBoundingClientRect().width || window.innerWidth;
          state.scrollY = window.scrollY;

          try {
            container.setPointerCapture(e.pointerId);
          } catch {
            // Pointer may already be released or non-capturable
          }

          // Pause GlassSurface MutationObserver invalidations during active drag
          container.setAttribute('data-glass-ignore', '');
          container.style.userSelect = 'none';
          (container.style as CSSStyleDeclaration & { webkitUserSelect?: string }).webkitUserSelect =
            'none';

          const activeEl = paneRefs.current[state.activeIdx];
          if (activeEl) {
            activeEl.style.transition = 'none';
            activeEl.style.willChange = 'transform';
          }
          state.samples = [{ t: performance.now(), x: rawDx }];
        } else {
          return;
        }
      }

      if (e.cancelable) e.preventDefault();

      const now = performance.now();
      state.samples.push({ t: now, x: rawDx });
      if (state.samples.length > 10) state.samples.shift();

      const effectiveDx = rawDx - state.lockOffsetX;
      const desiredDir: -1 | 0 | 1 = effectiveDx < 0 ? 1 : effectiveDx > 0 ? -1 : 0;
      const neighborIdx = state.activeIdx + desiredDir;
      const hasNeighbor =
        desiredDir !== 0 &&
        neighborIdx >= 0 &&
        neighborIdx < TAB_ORDER.length &&
        mountedTabsRef.current[TAB_ORDER[neighborIdx]];

      if (desiredDir !== state.dir) {
        if (state.dir !== 0) {
          resetPaneStyles(state.activeIdx + state.dir);
        }
        state.dir = hasNeighbor ? desiredDir : 0;
      }

      if (state.dir !== 0) {
        state.visualX = Math.max(-state.width, Math.min(state.width, effectiveDx * DRAG_RESISTANCE));
        const neighborEl = paneRefs.current[state.activeIdx + state.dir];
        if (neighborEl && neighborEl.style.visibility !== 'visible') {
          showNeighbor(state.activeIdx + state.dir, state.dir, state.width, state.scrollY, state.visualX);
        }
      } else {
        state.visualX = Math.max(-EDGE_MAX_PX, Math.min(EDGE_MAX_PX, effectiveDx * EDGE_RESISTANCE));
      }

      if (!state.rafId) {
        state.rafId = window.requestAnimationFrame(paintFrame);
      }
    };

    const endGesture = (e: PointerEvent, cancelled: boolean) => {
      const state = dragRef.current;
      if (e.pointerId !== state.pointerId) return;

      if (state.rafId) {
        window.cancelAnimationFrame(state.rafId);
        state.rafId = 0;
      }

      if (state.phase !== 'dragging') {
        state.phase = 'idle';
        state.pointerId = -1;
        return;
      }

      suppressClickUntilRef.current = performance.now() + 90;

      try {
        if (container.hasPointerCapture(e.pointerId)) {
          container.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      const vx = computeVelocity(state.samples);
      const absVisual = Math.abs(state.visualX);
      const distThreshold = Math.min(COMMIT_MAX_PX, Math.max(COMMIT_MIN_PX, state.width * COMMIT_RATIO));
      const sameDir = vx * state.visualX > 0;
      const reversing = vx * state.visualX < -0.15;
      const passedDistance = absVisual >= distThreshold;
      const passedFlick = absVisual >= FLICK_MIN_PX && Math.abs(vx) >= FLICK_MIN_VELOCITY && sameDir;
      const canCommit =
        !cancelled &&
        state.dir !== 0 &&
        (passedDistance || passedFlick) &&
        !(reversing && absVisual < state.width * REVERSAL_KEEP_RATIO);

      const activeEl = paneRefs.current[state.activeIdx];
      const neighborIdx = state.activeIdx + state.dir;
      const neighborEl = state.dir !== 0 ? paneRefs.current[neighborIdx] : null;
      const reduceMotion = prefersReducedMotion();
      const durationMs = reduceMotion ? 0 : canCommit ? SETTLE_COMMIT_MS : SETTLE_CANCEL_MS;

      state.phase = 'settling';

      if (durationMs === 0) {
        finishSettle(canCommit, neighborIdx, state.scrollY);
        return;
      }

      const transition = `transform ${durationMs}ms ${SETTLE_EASING}`;
      if (activeEl) {
        activeEl.style.transition = transition;
        activeEl.style.transform = canCommit
          ? `translate3d(${-state.dir * state.width}px, 0, 0)`
          : 'translate3d(0px, 0, 0)';
      }
      if (neighborEl && neighborEl.style.visibility === 'visible') {
        neighborEl.style.transition = transition;
        neighborEl.style.transform = canCommit
          ? 'translate3d(0px, 0, 0)'
          : `translate3d(${state.dir * state.width}px, 0, 0)`;
      }

      state.settleTimer = window.setTimeout(() => {
        finishSettle(canCommit, neighborIdx, state.scrollY);
      }, durationMs + 16);
    };

    const onPointerUp = (e: PointerEvent) => endGesture(e, false);
    const onPointerCancel = (e: PointerEvent) => endGesture(e, true);
    const onClickCapture = (e: MouseEvent) => {
      if (performance.now() < suppressClickUntilRef.current) {
        e.preventDefault();
        e.stopPropagation();
        suppressClickUntilRef.current = 0;
      }
    };

    container.addEventListener('pointerdown', onPointerDown, { passive: true });
    container.addEventListener('pointermove', onPointerMove, { passive: false });
    container.addEventListener('pointerup', onPointerUp, { passive: true });
    container.addEventListener('pointercancel', onPointerCancel, { passive: true });
    container.addEventListener('click', onClickCapture, { capture: true });

    return () => {
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerCancel);
      container.removeEventListener('click', onClickCapture, { capture: true });
      const state = dragRef.current;
      if (state.rafId) window.cancelAnimationFrame(state.rafId);
      if (state.settleTimer) window.clearTimeout(state.settleTimer);
      cleanupAllStyles();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 w-full overflow-x-clip overflow-y-clip"
      style={{ touchAction: 'pan-y' }}
    >
      {TAB_ORDER.map((tab, idx) => {
        if (!mountedTabs[tab]) return null;
        const isActive = tab === activeTab;
        return (
          <div
            key={tab}
            ref={(el) => {
              paneRefs.current[idx] = el;
            }}
            aria-hidden={!isActive}
            className={
              isActive
                ? 'relative mx-auto w-full max-w-xl px-4 pt-2 pb-28'
                : 'pointer-events-none invisible absolute top-0 left-0 right-0 mx-auto w-full max-w-xl px-4 pt-2 pb-28'
            }
            style={isActive ? undefined : { contain: 'layout style paint' }}
          >
            {renderTab(tab, isActive)}
          </div>
        );
      })}
    </div>
  );
}
