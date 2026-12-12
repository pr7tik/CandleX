import { useEffect, useRef, useState } from 'react';
import { useChartStore } from '../../stores/useChartStore';
import { useWatchlistStore } from '../../stores/useWatchlistStore';
import { WatchlistPanel } from '../watchlist/WatchlistPanel';

const COMPACT_WIDTH_KEY = 'candlex.rightSidebarCompactWidth.v1';
const FULL_WIDTH_KEY = 'candlex.rightSidebarFullWidth.v1';

const DEFAULT_COMPACT_WIDTH = 224;
const DEFAULT_FULL_WIDTH = 320;
const MIN_COMPACT_WIDTH = 140;
const MAX_COMPACT_WIDTH = 360;
const MIN_FULL_WIDTH = 220;
const MAX_FULL_WIDTH = 520;

function loadWidth(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.max(min, Math.min(max, Math.round(parsed)));
  } catch {
    return fallback;
  }
}

function saveWidth(key: string, width: number): void {
  try {
    localStorage.setItem(key, String(Math.round(width)));
  } catch {
    // Ignore storage quota errors
  }
}

export function RightSidebar() {
  const rightSidebarOpen = useChartStore((s) => s.rightSidebarOpen);
  const toggleRightSidebar = useChartStore((s) => s.toggleRightSidebar);
  const symbolsOnly = useWatchlistStore((s) => s.symbolsOnly);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [compactWidth, setCompactWidth] = useState(() =>
    loadWidth(COMPACT_WIDTH_KEY, DEFAULT_COMPACT_WIDTH, MIN_COMPACT_WIDTH, MAX_COMPACT_WIDTH),
  );
  const [fullWidth, setFullWidth] = useState(() =>
    loadWidth(FULL_WIDTH_KEY, DEFAULT_FULL_WIDTH, MIN_FULL_WIDTH, MAX_FULL_WIDTH),
  );
  const [isResizing, setIsResizing] = useState(false);

  const dragRef = useRef<{
    startX: number;
    originWidth: number;
    symbolsOnly: boolean;
  } | null>(null);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const delta = drag.startX - e.clientX;
      if (drag.symbolsOnly) {
        const next = Math.max(
          MIN_COMPACT_WIDTH,
          Math.min(MAX_COMPACT_WIDTH, Math.round(drag.originWidth + delta)),
        );
        setCompactWidth(next);
      } else {
        const next = Math.max(
          MIN_FULL_WIDTH,
          Math.min(MAX_FULL_WIDTH, Math.round(drag.originWidth + delta)),
        );
        setFullWidth(next);
      }
    };

    const onPointerUp = () => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';

      if (drag.symbolsOnly) {
        setCompactWidth((w) => {
          saveWidth(COMPACT_WIDTH_KEY, w);
          return w;
        });
      } else {
        setFullWidth((w) => {
          saveWidth(FULL_WIDTH_KEY, w);
          return w;
        });
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  if (!rightSidebarOpen) return null;

  const activeWidth = symbolsOnly ? compactWidth : fullWidth;

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      startX: e.clientX,
      originWidth: activeWidth,
      symbolsOnly,
    };
    setIsResizing(true);
    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';
  };

  if (isMobile) {
    const mobileWidthClass = symbolsOnly
      ? 'w-[min(196px,54vw)]'
      : 'w-[min(256px,70vw)]';

    return (
      <>
        <div
          aria-hidden="true"
          onClick={toggleRightSidebar}
          className="absolute inset-0 z-30 bg-black/15"
        />
        <aside
          data-mobile-watchlist="true"
          aria-label="Watchlist and Redlist Sidebar"
          className={`absolute inset-y-0 right-0 z-40 ${mobileWidthClass} border-l border-white/15 bg-black/45 backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl transition-[width] duration-150`}
        >
          <WatchlistPanel isMobileOverlay />
        </aside>
      </>
    );
  }

  return (
    <aside
      aria-label="Watchlist and Redlist Sidebar"
      style={{ width: activeWidth }}
      className={`relative shrink-0 border-l border-white/25 bg-black flex flex-col overflow-hidden ${
        isResizing ? '' : 'transition-[width] duration-150'
      }`}
    >
      {/* Left-edge horizontal resize handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize watchlist sidebar"
        data-testid="right-sidebar-resize-handle"
        title="Drag to resize Watchlist width"
        onPointerDown={handleResizePointerDown}
        className={`absolute inset-y-0 left-0 z-20 w-1.5 -translate-x-0.5 cursor-ew-resize transition-colors ${
          isResizing ? 'bg-white/60' : 'hover:bg-white/40'
        }`}
      />
      <WatchlistPanel />
    </aside>
  );
}
