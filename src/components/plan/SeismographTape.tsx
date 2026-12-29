import { memo, useEffect, useRef } from 'react';

const SEISMO_STORAGE_KEY = 'plssturdy_seismo_v1';
const MAX_SAMPLES = 240; // 최대 길이 제한 (오래된 끝부분 자동 트림)
const ROW_STEP = 4; // 샘플 1개당 세로 픽셀
const PEN_TIP_Y = 12; // 캔버스 내 바늘 끝 Y 좌표 (잉크가 찍히는 지점)
const BOTTOM_PAD = 24;
const VIEWPORT_HEIGHT = 210; // 고정 뷰포트 높이 (캔버스 백버퍼 재할당 방지)
const MAX_TAPE_HEIGHT = PEN_TIP_Y + MAX_SAMPLES * ROW_STEP + BOTTOM_PAD;
const BASE_SCROLL_PX_PER_SEC = 18; // 기본 속도: 1초에 18px 아래로 흐름
const FAST_SCROLL_PX_PER_SEC = 72; // 개발자 100배속 시 속도
const GRID_SIZE = 16;
const SAVE_INTERVAL_MS = 10000; // 애니메이션 중 동기 localStorage I/O 최소화
const MIN_FRAME_MS = 15; // 120Hz/144Hz 환경에서도 최대 ~60fps로 제한

export interface SeismoSample {
  /** -1 ~ 1 진폭 */
  amp: number;
  color: string;
  subjectId: string;
  label?: string;
  ts: number; // epoch ms
}

interface StoredSeismo {
  businessDate: string;
  samples: SeismoSample[];
}

interface SeismographTapeProps {
  businessDate: string;
  isRunning: boolean;
  startedAt?: number | null;
  subjectId: string | null;
  subjectName: string;
  accentColor: string;
  speedMultiplier?: number;
  isActive?: boolean;
}

function loadSamples(businessDate: string): SeismoSample[] {
  try {
    const raw = window.localStorage.getItem(SEISMO_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<StoredSeismo>;
    if (parsed.businessDate !== businessDate || !Array.isArray(parsed.samples)) {
      return [];
    }
    return parsed.samples
      .filter(
        (s): s is SeismoSample =>
          typeof s === 'object' &&
          s !== null &&
          typeof s.amp === 'number' &&
          typeof s.color === 'string' &&
          typeof s.subjectId === 'string' &&
          typeof s.ts === 'number',
      )
      .slice(-MAX_SAMPLES);
  } catch {
    return [];
  }
}

function saveSamples(businessDate: string, samples: SeismoSample[]) {
  try {
    const payload: StoredSeismo = {
      businessDate,
      samples: samples.slice(-MAX_SAMPLES),
    };
    window.localStorage.setItem(SEISMO_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // 저장 실패 무시
  }
}

function formatHHMM(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export const SeismographTape = memo(function SeismographTape({
  businessDate,
  isRunning,
  startedAt = null,
  subjectId,
  subjectName,
  accentColor,
  speedMultiplier = 1,
  isActive = true,
}: SeismographTapeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const needleRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const widthRef = useRef(300);
  const dprRef = useRef(1);
  const scrollTopRef = useRef(0);
  const lastSpacerHeightRef = useRef(VIEWPORT_HEIGHT);
  const pendingPaintRafRef = useRef(0);
  const hhmmCacheRef = useRef<Map<number, string>>(new Map());

  const samplesRef = useRef<SeismoSample[]>([]);
  const phaseRef = useRef(0);
  const waveBurstRef = useRef(0);
  const liveAmpRef = useRef(0);
  const scrollPxRef = useRef(0); // 현재 샘플 생성 이후 흐른 연속 픽셀 오프셋 (0 ~ ROW_STEP)
  const gridOffsetRef = useRef(0); // 모눈종이 배경 스크롤 오프셋
  const lastSaveAtRef = useRef(0);
  const prevSubjectRef = useRef<string | null>(null);
  const wasRunningRef = useRef(false);
  const hasInitializedRunRef = useRef(false);
  const wasInactiveRef = useRef(false);
  const themeDarkRef = useRef(false);
  const isRunningRef = useRef(isRunning);
  isRunningRef.current = isRunning;

  const getHHMM = (ts: number): string => {
    const minuteKey = Math.floor(ts / 60000);
    const cache = hhmmCacheRef.current;
    const hit = cache.get(minuteKey);
    if (hit) return hit;
    const formatted = formatHHMM(ts);
    if (cache.size > 120) cache.clear();
    cache.set(minuteKey, formatted);
    return formatted;
  };

  const syncCanvasSize = useRef<() => void>(() => {});
  syncCanvasSize.current = () => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const width = Math.max(240, wrap.clientWidth);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(VIEWPORT_HEIGHT * dpr);

    widthRef.current = width;
    dprRef.current = dpr;

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${VIEWPORT_HEIGHT}px`;
      ctxRef.current = canvas.getContext('2d');
    } else if (!ctxRef.current) {
      ctxRef.current = canvas.getContext('2d');
    }
  };

  const paintRef = useRef<() => void>(() => {});
  paintRef.current = () => {
    const ctx = ctxRef.current;
    const inner = innerRef.current;
    if (!ctx || !inner) return;

    const samples = samplesRef.current;
    const width = widthRef.current;
    const dpr = dprRef.current;
    const scrollTop = scrollTopRef.current;

    // 스크롤바용 스페이서 높이만 갱신 (고정 높이 컨테이너 내부라 외부 리플로우 없음)
    const desiredHeight = Math.min(
      MAX_TAPE_HEIGHT,
      Math.max(VIEWPORT_HEIGHT, PEN_TIP_Y + samples.length * ROW_STEP + BOTTOM_PAD),
    );
    if (desiredHeight !== lastSpacerHeightRef.current) {
      lastSpacerHeightRef.current = desiredHeight;
      inner.style.height = `${desiredHeight}px`;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, VIEWPORT_HEIGHT);

    const isDark = themeDarkRef.current;
    const centerX = width * 0.46;
    const maxSwing = Math.min(54, width * 0.19);
    const subOffset = isRunning ? scrollPxRef.current : 0;

    // 바늘 위치 즉시 동기화 (GPU 합성 transform)
    if (needleRef.current) {
      const tipX = isRunning ? liveAmpRef.current * maxSwing : 0;
      needleRef.current.style.transform = `translate3d(calc(-50% + ${tipX.toFixed(2)}px), 0, 0)`;
    }

    // 모눈종이 배경을 GPU 합성 transform 레이어로 이동 (background-position 리페인트 제거)
    if (gridRef.current) {
      const rawOffset = (gridOffsetRef.current - scrollTop) % GRID_SIZE;
      const gridY = rawOffset < 0 ? rawOffset + GRID_SIZE : rawOffset;
      gridRef.current.style.transform = `translate3d(0, ${gridY.toFixed(2)}px, 0)`;
    }

    // 중앙 기준선
    ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(centerX, 0);
    ctx.lineTo(centerX, VIEWPORT_HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    if (samples.length === 0) {
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
      ctx.fillStyle = isDark ? 'rgba(203, 213, 225, 0.42)' : 'rgba(71, 85, 105, 0.42)';
      ctx.textAlign = 'center';
      ctx.fillText('공부를 시작하면 과목 색으로 기록됩니다', centerX, VIEWPORT_HEIGHT * 0.48 - scrollTop);
      return;
    }

    const newestIdx = samples.length - 1;
    const head = samples[newestIdx];
    const originY = PEN_TIP_Y + subOffset - scrollTop;

    // 뷰포트에 보이는 샘플 행 범위만 계산 (컬링)
    const startRow = Math.max(0, Math.floor((scrollTop - PEN_TIP_Y - subOffset) / ROW_STEP) - 2);
    const endRow = Math.min(
      newestIdx,
      Math.ceil((scrollTop + VIEWPORT_HEIGHT - PEN_TIP_Y - subOffset) / ROW_STEP) + 2,
    );

    ctx.lineWidth = 1.9;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // 바늘 끝에서 최신 샘플까지 실시간 잉크 연결
    if (isRunning && startRow === 0) {
      const tipY = PEN_TIP_Y - scrollTop;
      const headY = originY;
      if (headY >= -16 && tipY <= VIEWPORT_HEIGHT + 16) {
        ctx.strokeStyle = accentColor;
        ctx.beginPath();
        ctx.moveTo(centerX + liveAmpRef.current * maxSwing, tipY);
        ctx.lineTo(centerX + head.amp * maxSwing, headY);
        ctx.stroke();
      }
    }

    // 보이는 샘플만 연결 (색이 바뀌는 구간만 stroke flush해서 draw call 최소화)
    if (endRow > startRow) {
      let currentStrokeColor = '';
      ctx.beginPath();
      for (let row = startRow; row < endRow; row++) {
        const i = newestIdx - row;
        const cur = samples[i];
        const older = samples[i - 1];
        const y1 = originY + row * ROW_STEP;
        const y2 = y1 + ROW_STEP;

        const x1 = centerX + cur.amp * maxSwing;
        const x2 = centerX + older.amp * maxSwing;

        if (cur.color !== currentStrokeColor) {
          if (currentStrokeColor) ctx.stroke();
          currentStrokeColor = cur.color;
          ctx.strokeStyle = currentStrokeColor;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
        }
        ctx.lineTo(x2, y2);
      }
      if (currentStrokeColor) ctx.stroke();
    }

    // 보이는 범위의 왼쪽 시간 눈금 & 오른쪽 과목 라벨만 그리기
    ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif';
    ctx.textBaseline = 'middle';
    const labelRightX = Math.min(width - 10, centerX + maxSwing + 10);

    for (let row = startRow; row <= endRow; row++) {
      const s = samples[newestIdx - row];
      const y = originY + row * ROW_STEP;
      if (y < -12 || y > VIEWPORT_HEIGHT + 12) continue;

      if (row > 0 && row % 24 === 0) {
        ctx.textAlign = 'left';
        ctx.fillStyle = isDark ? 'rgba(148, 163, 184, 0.65)' : 'rgba(100, 116, 139, 0.68)';
        ctx.fillText(getHHMM(s.ts), 10, y);

        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(42, y);
        ctx.lineTo(width - 8, y);
        ctx.stroke();
      }

      if (s.label) {
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(centerX + s.amp * maxSwing + 4, y);
        ctx.lineTo(labelRightX - 4, y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        ctx.textAlign = 'left';
        ctx.fillStyle = s.color;
        ctx.fillText(
          `${s.label} · ${getHHMM(s.ts)}`,
          labelRightX,
          y,
          Math.max(40, width - labelRightX - 8),
        );
      }
    }
  };

  // 초기 로드
  useEffect(() => {
    themeDarkRef.current = document.documentElement.dataset.theme === 'dark';
    samplesRef.current = loadSamples(businessDate);
    scrollPxRef.current = 0;
    syncCanvasSize.current();
    paintRef.current();
  }, [businessDate]);

  // 리사이즈 / 스크롤 / 테마 감지 / 백그라운드 저장
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    themeDarkRef.current = document.documentElement.dataset.theme === 'dark';
    syncCanvasSize.current();
    paintRef.current();

    const ro = new ResizeObserver(() => {
      syncCanvasSize.current();
      paintRef.current();
    });
    ro.observe(wrap);

    const onScroll = () => {
      scrollTopRef.current = wrap.scrollTop;
      // 실행 중에는 rAF 루프가 이미 다음 프레임에 반영하므로 일시정지 상태에서만 1회 예약
      if (!isRunningRef.current && !pendingPaintRafRef.current) {
        pendingPaintRafRef.current = window.requestAnimationFrame(() => {
          pendingPaintRafRef.current = 0;
          paintRef.current();
        });
      }
    };
    wrap.addEventListener('scroll', onScroll, { passive: true });

    const mo = new MutationObserver(() => {
      themeDarkRef.current = document.documentElement.dataset.theme === 'dark';
      paintRef.current();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        saveSamples(businessDate, samplesRef.current);
      }
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);

    return () => {
      ro.disconnect();
      wrap.removeEventListener('scroll', onScroll);
      mo.disconnect();
      if (pendingPaintRafRef.current) {
        window.cancelAnimationFrame(pendingPaintRafRef.current);
        pendingPaintRafRef.current = 0;
      }
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      saveSamples(businessDate, samplesRef.current);
    };
  }, [businessDate]);

  // 최대 60fps 연속 지진계 루프 (일시정지/비활성 탭 시 rAF 완전 중지 + 복귀 시 경과 시간 자동 채우기)
  useEffect(() => {
    const isInitialMount = !hasInitializedRunRef.current;
    hasInitializedRunRef.current = true;

    if (!isRunning) {
      wasRunningRef.current = false;
      wasInactiveRef.current = !isActive;
      liveAmpRef.current = 0;
      scrollPxRef.current = 0;
      saveSamples(businessDate, samplesRef.current);
      paintRef.current();
      return;
    }

    if (!isActive) {
      wasInactiveRef.current = true;
      saveSamples(businessDate, samplesRef.current);
      return;
    }

    const shouldBackfill = isInitialMount || wasInactiveRef.current;
    wasInactiveRef.current = false;

    const isFast = speedMultiplier > 1;
    const scrollSpeed = isFast ? FAST_SCROLL_PX_PER_SEC : BASE_SCROLL_PX_PER_SEC;
    const freq = isFast ? 14 : 5.6;
    const sampleIntervalMs = (ROW_STEP / scrollSpeed) * 1000;
    const sampleDt = ROW_STEP / scrollSpeed;

    const advanceWave = (dt: number): number => {
      phaseRef.current += dt * freq;
      waveBurstRef.current = Math.max(0, waveBurstRef.current - dt * 0.7);
      if (Math.random() < dt * (isFast ? 2.5 : 0.7)) {
        waveBurstRef.current = Math.min(1, waveBurstRef.current + 0.55 + Math.random() * 0.45);
      }
      const envelope = 0.3 + waveBurstRef.current * 0.7;
      const targetAmp =
        (Math.sin(phaseRef.current) * 0.55 +
          Math.sin(phaseRef.current * 2.37 + 0.8) * 0.32 +
          Math.sin(phaseRef.current * 4.11) * 0.16) *
        envelope;
      return Math.max(-1, Math.min(1, targetAmp));
    };

    const backfillElapsedSamples = (nowMs: number, allowFromStartedAt: boolean): boolean => {
      if (!subjectId) return false;
      const samples = samplesRef.current;
      const last = samples[samples.length - 1];
      const matchesActiveRun =
        Boolean(last) &&
        last.subjectId === subjectId &&
        (!startedAt || last.ts >= startedAt - 1000);

      let anchorTs: number | null = null;
      if (matchesActiveRun) {
        anchorTs = last.ts;
      } else if (allowFromStartedAt && startedAt && nowMs > startedAt) {
        anchorTs = startedAt;
      }
      if (anchorTs === null) return false;

      const gapMs = nowMs - anchorTs;
      if (gapMs < sampleIntervalMs * 1.5) return false;

      const rawCount = Math.floor(gapMs / sampleIntervalMs);
      const count = Math.min(MAX_SAMPLES, rawCount);
      if (count <= 0) return false;

      const startTs = nowMs - count * sampleIntervalMs;
      const replaceAll = rawCount >= MAX_SAMPLES || !matchesActiveRun;
      const generated: SeismoSample[] = [];
      const subSteps = 4;
      const subDt = sampleDt / subSteps;

      for (let k = 1; k <= count; k++) {
        let amp = 0;
        for (let s = 0; s < subSteps; s++) {
          amp = advanceWave(subDt);
        }
        generated.push({
          amp,
          color: accentColor,
          subjectId,
          ...(replaceAll && k === 1 ? { label: subjectName } : {}),
          ts: Math.round(startTs + k * sampleIntervalMs),
        });
      }

      if (replaceAll) {
        samplesRef.current = generated;
      } else {
        samplesRef.current.push(...generated);
        if (samplesRef.current.length > MAX_SAMPLES) {
          samplesRef.current.splice(0, samplesRef.current.length - MAX_SAMPLES);
        }
      }

      liveAmpRef.current = generated[generated.length - 1].amp;
      scrollPxRef.current = 0;
      gridOffsetRef.current = (gridOffsetRef.current + count * ROW_STEP) % GRID_SIZE;
      saveSamples(businessDate, samplesRef.current);
      return true;
    };

    const nowInit = Date.now();
    const isFreshStartOrSwitch = !wasRunningRef.current || prevSubjectRef.current !== subjectId;
    wasRunningRef.current = true;
    prevSubjectRef.current = subjectId;

    const didBackfill = shouldBackfill ? backfillElapsedSamples(nowInit, true) : false;

    if (!didBackfill && isFreshStartOrSwitch && subjectId) {
      const last = samplesRef.current[samplesRef.current.length - 1];
      const alreadyHasCurrentRunSample =
        isInitialMount &&
        Boolean(last) &&
        last.subjectId === subjectId &&
        Boolean(startedAt) &&
        last.ts >= (startedAt as number) - 1000;

      if (!alreadyHasCurrentRunSample) {
        waveBurstRef.current = 0.85;
        samplesRef.current.push({
          amp: liveAmpRef.current,
          color: accentColor,
          subjectId,
          label: subjectName,
          ts: nowInit,
        });
        if (samplesRef.current.length > MAX_SAMPLES) {
          samplesRef.current.splice(0, samplesRef.current.length - MAX_SAMPLES);
        }
        scrollPxRef.current = 0;
        saveSamples(businessDate, samplesRef.current);
      }
    }

    if (didBackfill) {
      paintRef.current();
    }

    let rafId = 0;
    let lastPerf = performance.now();

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        if (backfillElapsedSamples(Date.now(), false)) {
          paintRef.current();
        }
        lastPerf = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    const loop = (perfNow: number) => {
      rafId = window.requestAnimationFrame(loop);
      const elapsedMs = perfNow - lastPerf;
      if (elapsedMs < MIN_FRAME_MS) return;
      const dt = Math.min(0.05, Math.max(0.001, elapsedMs / 1000));
      lastPerf = perfNow;

      // 자연스러운 지진파 진폭 생성 (연속 위상 + 간헐적 버스트)
      liveAmpRef.current = advanceWave(dt);

      // 종이를 매 프레임 부드럽게 아래로 이동
      const movePx = dt * scrollSpeed;
      scrollPxRef.current += movePx;
      gridOffsetRef.current = (gridOffsetRef.current + movePx) % GRID_SIZE;

      // ROW_STEP(4px)만큼 이동할 때마다 현재 바늘 끝 좌표를 샘플로 고정 -> 펜이 지나간 그대로 그려짐!
      while (scrollPxRef.current >= ROW_STEP && subjectId) {
        scrollPxRef.current -= ROW_STEP;
        samplesRef.current.push({
          amp: liveAmpRef.current,
          color: accentColor,
          subjectId,
          ts: Date.now(),
        });
        if (samplesRef.current.length > MAX_SAMPLES) {
          samplesRef.current.splice(0, samplesRef.current.length - MAX_SAMPLES);
        }
      }

      const now = Date.now();
      if (now - lastSaveAtRef.current >= SAVE_INTERVAL_MS) {
        lastSaveAtRef.current = now;
        saveSamples(businessDate, samplesRef.current);
      }

      paintRef.current();
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisible);
      saveSamples(businessDate, samplesRef.current);
    };
  }, [isRunning, isActive, startedAt, subjectId, subjectName, accentColor, businessDate, speedMultiplier]);

  return (
    <div data-glass-ignore="" className="mt-4">
      {/* 배출구 슬롯 + 지진계 스타일러스 바늘 */}
      <div className="relative flex flex-col items-center">
        <div className="w-full h-3.5 rounded-full bg-[rgb(15_23_42/0.12)] dark:bg-[rgb(0_0_0/0.48)] border border-[rgb(255_255_255/0.55)] dark:border-[rgb(255_255_255/0.1)] shadow-[inset_0_2px_5px_rgba(0,0,0,0.22)] relative overflow-hidden">
          <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-[rgb(15_23_42/0.42)] dark:bg-[rgb(0_0_0/0.8)]" />
        </div>

        {/* 바늘 헤드 (캔버스 centerX = 46% 및 PEN_TIP_Y와 정확히 정렬) */}
        <div className="relative -mt-2.5 z-10 w-full h-7 pointer-events-none">
          <div
            ref={needleRef}
            className="absolute top-0 flex flex-col items-center will-change-transform"
            style={{ left: '46%', transform: 'translate3d(-50%, 0, 0)' }}
          >
            <div className="w-4 h-4 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-sm flex items-center justify-center">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: accentColor }}
              />
            </div>
            <div
              className="w-[2px] h-4 rounded-b-full -mt-0.5"
              style={{ backgroundColor: accentColor }}
            />
          </div>
        </div>
      </div>

      {/* 고정 뷰포트 캔버스 + GPU 모눈 레이어 + 투명 스크롤 레이어 */}
      <div className="relative -mt-3 mx-1.5">
        <div
          className="seismo-paper relative overflow-hidden rounded-b-[16px] border-x border-b border-[var(--border-subtle)] shadow-[0_8px_20px_rgba(15,40,80,0.08)]"
          style={{ height: `${VIEWPORT_HEIGHT}px`, contain: 'layout size paint' }}
        >
          {/* 모눈종이 배경 (transform: translate3d로만 이동 → 리페인트 없음) */}
          <div
            ref={gridRef}
            aria-hidden="true"
            className="seismo-grid pointer-events-none absolute inset-x-0 -top-4 bottom-0 will-change-transform"
          />

          {/* 뷰포트 고정 크기 캔버스 (샘플 증가 시 백버퍼 재할당 없음) */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 block w-full h-full"
          />

          {/* 네이티브 스크롤 컨테이너 (스페이서 높이만 변경) */}
          <div
            ref={wrapRef}
            className="relative h-full w-full overflow-y-auto overflow-x-hidden"
          >
            <div ref={innerRef} style={{ height: `${VIEWPORT_HEIGHT}px` }} className="w-full" />
          </div>
        </div>

        {/* 하단 말림 페이드 */}
        <div className="seismo-fade pointer-events-none absolute inset-x-0 bottom-0 h-8 rounded-b-[16px]" />
      </div>
    </div>
  );
});
