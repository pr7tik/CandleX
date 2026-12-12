import { useEffect, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { useFullscreen } from '../../utils/fullscreen';

interface MobileFullscreenPromptProps {
  showBottomBarPointer?: boolean;
}

export function MobileFullscreenPrompt({
  showBottomBarPointer = false,
}: MobileFullscreenPromptProps) {
  const { isFullscreen, enterFullscreen } = useFullscreen();
  const [dismissed, setDismissed] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!isMobile || isFullscreen || dismissed) return null;

  return (
    <div
      data-testid="mobile-fullscreen-prompt"
      role="dialog"
      aria-modal="false"
      aria-label="Fullscreen mode suggestion"
      className={`fixed inset-x-3 z-[120] mx-auto max-w-[360px] sm:hidden animate-mobile-prompt ${
        showBottomBarPointer ? 'bottom-14' : 'bottom-5'
      }`}
    >
      <div className="relative rounded-2xl border border-white/20 bg-[#090c12]/92 px-3.5 py-3 text-[#e5e7eb] shadow-[0_18px_48px_rgba(0,0,0,0.9),0_0_32px_rgba(41,98,255,0.2)] backdrop-blur-2xl">
        {/* Subtle ambient accent glow matching CandleX theme */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-2xl bg-[radial-gradient(circle_at_12%_20%,rgba(56,189,248,0.16),transparent_52%)]"
        />

        <div className="relative flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.2)]">
            <Maximize2 className="h-4 w-4" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold tracking-tight text-white">
                Fullscreen Chart View
              </h3>
              <button
                type="button"
                data-testid="mobile-fullscreen-prompt-close"
                onClick={() => setDismissed(true)}
                aria-label="Close fullscreen suggestion"
                className="-mr-1 rounded-full p-1 text-[#8e929e] transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-0.5 text-[11.5px] leading-snug text-[#a3a6b0]">
              Hide browser bars for an edge-to-edge chart.
            </p>
          </div>
        </div>

        <div className="relative mt-2.5 flex items-center justify-between gap-2 pl-12">
          <button
            type="button"
            data-testid="mobile-fullscreen-prompt-dismiss"
            onClick={() => setDismissed(true)}
            className="text-[11.5px] font-medium text-[#8e929e] transition-colors hover:text-white"
          >
            Later
          </button>

          <button
            type="button"
            data-testid="mobile-fullscreen-prompt-accept"
            onClick={() => {
              enterFullscreen();
              setDismissed(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[12px] font-semibold text-[#0b0e15] shadow-[0_4px_16px_rgba(255,255,255,0.2)] transition-transform active:scale-95 hover:bg-[#f1f2f4]"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Go Fullscreen</span>
          </button>
        </div>

        {/* Pointer caret aimed directly at the bottom-bar Fullscreen icon */}
        {showBottomBarPointer && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 left-[55.2%] h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-white/20 bg-[#090c12]/95"
          />
        )}
      </div>
    </div>
  );
}
