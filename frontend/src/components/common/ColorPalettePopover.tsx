import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Plus } from 'lucide-react';

export const PALETTE_ROWS: readonly (readonly string[])[] = [
  // Row 1: Grayscale
  ['#ffffff', '#e0e3eb', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#131722', '#000000'],
  // Row 2: Vivid base hues
  ['#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63'],
  // Row 3: Pastel
  ['#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#b2dfdb', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0'],
  // Row 4: Light
  ['#f799a0', '#ffcc80', '#fff59d', '#a5d6a7', '#80cbc4', '#80deea', '#90bff9', '#b39ddb', '#ce93d8', '#f48fb1'],
  // Row 5: Medium-light
  ['#f56873', '#ffb74d', '#fff176', '#81c784', '#4db6ac', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292'],
  // Row 6: Medium
  ['#f23645', '#ffa726', '#ffee58', '#66bb6a', '#26a69a', '#26c6da', '#3179f5', '#7e57c2', '#ab47bc', '#ec407a'],
  // Row 7: Dark
  ['#b22833', '#ef6c00', '#fbc02d', '#2e7d32', '#00695c', '#00838f', '#1848cc', '#4527a0', '#6a1b9a', '#ad1457'],
  // Row 8: Deepest
  ['#801922', '#e65100', '#f57f17', '#1b5e20', '#004d40', '#006064', '#0c3299', '#311b92', '#4a148c', '#880e4f'],
];

const CUSTOM_COLORS_STORAGE_KEY = 'candlex.customColors.v1';

function loadCustomColors(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_COLORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveCustomColors(colors: string[]): void {
  try {
    localStorage.setItem(CUSTOM_COLORS_STORAGE_KEY, JSON.stringify(colors.slice(0, 8)));
  } catch {
    // Ignore storage errors
  }
}

interface ColorPaletteButtonProps {
  color: string;
  onChange: (hex: string) => void;
  label?: string;
  disabled?: boolean;
  opacity?: number;
  onOpacityChange?: (opacity: number) => void;
  align?: 'left' | 'right';
  variant?: 'default' | 'swatch';
}

const POPOVER_WIDTH = 236;

export function ColorPaletteButton({
  color,
  onChange,
  label,
  disabled = false,
  opacity,
  onOpacityChange,
  align = 'left',
  variant = 'default',
}: ColorPaletteButtonProps) {
  const [open, setOpen] = useState(false);
  const [customColors, setCustomColors] = useState<string[]>(loadCustomColors);
  const [mobilePopoverStyle, setMobilePopoverStyle] = useState<React.CSSProperties | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const nativePickerRef = useRef<HTMLInputElement | null>(null);

  const updateMobilePosition = useCallback(() => {
    if (typeof window === 'undefined' || window.innerWidth >= 640) {
      setMobilePopoverStyle(null);
      return;
    }
    const triggerEl = wrapperRef.current;
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const preferredLeft = align === 'right' ? rect.right - POPOVER_WIDTH : rect.left;
    const clampedLeft = Math.max(
      8,
      Math.min(window.innerWidth - POPOVER_WIDTH - 8, preferredLeft),
    );
    const estimatedHeight = opacity !== undefined ? 286 : 236;
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
      setMobilePopoverStyle({
        position: 'fixed',
        left: clampedLeft,
        bottom: Math.max(8, window.innerHeight - rect.top + 6),
        width: POPOVER_WIDTH,
      });
    } else {
      setMobilePopoverStyle({
        position: 'fixed',
        left: clampedLeft,
        top: Math.max(8, rect.bottom + 6),
        width: POPOVER_WIDTH,
      });
    }
  }, [align, opacity]);

  useLayoutEffect(() => {
    if (!open) {
      setMobilePopoverStyle(null);
      return;
    }
    updateMobilePosition();
  }, [open, updateMobilePosition]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent | MouseEvent) => {
      const target = e.target as Node;
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleViewportChange = () => {
      if (window.innerWidth < 640) {
        updateMobilePosition();
      } else {
        setMobilePopoverStyle(null);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [open, updateMobilePosition]);

  const handleAddCustomColor = (hex: string) => {
    const normalized = hex.toLowerCase();
    onChange(normalized);
    setCustomColors((prev) => {
      if (prev.includes(normalized)) return prev;
      const next = [normalized, ...prev].slice(0, 8);
      saveCustomColors(next);
      return next;
    });
  };

  const opacityPercent = opacity !== undefined ? Math.round(opacity * 100) : 100;

  const popoverInner = (
    <>
      {/* 10x8 Color Grid */}
      <div className="space-y-1.5">
        {PALETTE_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="grid grid-cols-10 gap-1">
            {row.map((swatch, cIdx) => {
              const isSelected = color.toLowerCase() === swatch.toLowerCase();
              return (
                <button
                  key={`${rIdx}-${cIdx}`}
                  type="button"
                  onClick={() => onChange(swatch)}
                  title={swatch}
                  className={`h-[17px] w-[17px] rounded-[3px] transition-transform hover:scale-110 ${
                    isSelected
                      ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0b0b0d]'
                      : 'border border-white/10'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div className="my-2.5 h-px bg-[#1f1f24]" />

      {/* Custom Color "+" Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => nativePickerRef.current?.click()}
          title="Add custom color"
          className="flex h-5 w-5 items-center justify-center rounded border border-[#2e2e36] text-[#b2b5be] hover:border-[#4b4b55] hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <input
          ref={nativePickerRef}
          type="color"
          value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#2962ff'}
          onChange={(e) => handleAddCustomColor(e.target.value)}
          className="sr-only"
          tabIndex={-1}
        />
        {customColors.map((custom) => {
          const isSelected = color.toLowerCase() === custom.toLowerCase();
          return (
            <button
              key={custom}
              type="button"
              onClick={() => onChange(custom)}
              title={custom}
              className={`h-[17px] w-[17px] rounded-[3px] ${
                isSelected
                  ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0b0b0d]'
                  : 'border border-white/15'
              }`}
              style={{ backgroundColor: custom }}
            />
          );
        })}
      </div>

      {/* Optional Opacity Slider */}
      {opacity !== undefined && onOpacityChange && (
        <div className="mt-2.5 space-y-1.5">
          <div className="text-[11px] text-[#787b86]">Opacity</div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={opacityPercent}
                onChange={(e) => onOpacityChange(Number(e.target.value) / 100)}
                className="h-2 w-full cursor-pointer appearance-none rounded-full"
                style={{
                  background: `linear-gradient(to right, transparent, ${color})`,
                }}
              />
            </div>
            <span className="w-11 rounded border border-[#242429] bg-black px-1.5 py-0.5 text-center font-mono-num text-[11px] text-[#e5e7eb]">
              {opacityPercent}%
            </span>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="relative inline-flex items-center" ref={wrapperRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        title={label ?? 'Choose color'}
        aria-label={label ?? 'Choose color'}
        className={
          variant === 'swatch'
            ? 'inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#3a3a40] bg-[#161618] p-1 transition-colors hover:border-[#5a5a64] disabled:opacity-40 disabled:cursor-not-allowed'
            : 'inline-flex items-center gap-1.5 rounded border border-[#242429] bg-black px-1.5 py-0.5 text-[11px] text-[#e5e7eb] hover:border-[#3a3a42] disabled:opacity-40 disabled:cursor-not-allowed'
        }
      >
        {variant === 'swatch' ? (
          <span
            className="h-full w-full rounded-[4px]"
            style={{ backgroundColor: color }}
          />
        ) : (
          <>
            {label && <span className="text-[10px] text-[#b2b5be]">{label}</span>}
            <span
              className="h-3.5 w-4 rounded-[2px] border border-white/25"
              style={{ backgroundColor: color }}
            />
          </>
        )}
      </button>

      {open &&
        (mobilePopoverStyle && typeof document !== 'undefined'
          ? createPortal(
              <div
                ref={popoverRef}
                data-chart-ui="true"
                onClick={(e) => e.stopPropagation()}
                style={mobilePopoverStyle}
                className="z-[70] rounded-lg border border-[#242429] bg-[#0b0b0d] p-2.5 shadow-2xl"
              >
                {popoverInner}
              </div>,
              document.body,
            )
          : (
            <div
              ref={popoverRef}
              data-chart-ui="true"
              className={`absolute top-full mt-1.5 z-50 w-[236px] rounded-lg border border-[#242429] bg-[#0b0b0d] p-2.5 shadow-2xl ${
                align === 'right' ? 'right-0' : 'left-0'
              }`}
            >
              {popoverInner}
            </div>
          ))}
    </div>
  );
}
