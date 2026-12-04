import type { ComponentType, SVGProps } from 'react';
import type { DrawableToolType } from '@candlex/shared';

/**
 * Open-center 4-tick crosshair ("Cross") icon matching TradingView's Cursors icon.
 */
export function CrossCursorIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      className={className}
      {...props}
    >
      <line x1="12" y1="3" x2="12" y2="8.5" />
      <line x1="12" y1="15.5" x2="12" y2="21" />
      <line x1="3" y1="12" x2="8.5" y2="12" />
      <line x1="15.5" y1="12" x2="21" y2="12" />
    </svg>
  );
}

/**
 * Trendline / "Lines" icon: crisp diagonal segment with hollow circular anchor nodes.
 */
export function LinesIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <line x1="6.8" y1="17.2" x2="17.2" y2="6.8" />
      <circle cx="5.2" cy="18.8" r="2.3" fill="#000000" />
      <circle cx="18.8" cy="5.2" r="2.3" fill="#000000" />
    </svg>
  );
}

/**
 * Vertical line icon with center anchor node.
 */
export function VerticalLineIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      className={className}
      {...props}
    >
      <line x1="12" y1="3" x2="12" y2="21" />
      <circle cx="12" cy="12" r="2.3" fill="#000000" />
    </svg>
  );
}

/**
 * Rectangle icon with opposite corner anchor nodes.
 */
export function RectangleToolIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <rect x="4.5" y="6" width="15" height="12" rx="1" />
      <circle cx="4.5" cy="18" r="1.9" fill="#000000" />
      <circle cx="19.5" cy="6" r="1.9" fill="#000000" />
    </svg>
  );
}

/**
 * "Fib Trace" icon: 4 crisp parallel horizontal levels with offset circular anchor nodes.
 */
export function FibTraceIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <line x1="3" y1="5" x2="21" y2="5" />
      <line x1="3" y1="9.6" x2="16.2" y2="9.6" />
      <line x1="3" y1="14.4" x2="21" y2="14.4" />
      <line x1="7.8" y1="19" x2="21" y2="19" />
      <circle cx="18.6" cy="9.6" r="2.1" fill="#000000" />
      <circle cx="5.4" cy="19" r="2.1" fill="#000000" />
    </svg>
  );
}

/**
 * Fibonacci Extension icon: 3-point impulse/retracement legs with horizontal extension levels.
 */
export function FibExtensionIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M4 18.5 10.5 6.5 14.5 13" />
      <line x1="12" y1="6.5" x2="21" y2="6.5" />
      <line x1="14.5" y1="13" x2="21" y2="13" />
      <line x1="12" y1="18.5" x2="21" y2="18.5" />
      <circle cx="4" cy="18.5" r="2" fill="#000000" />
      <circle cx="10.5" cy="6.5" r="2" fill="#000000" />
      <circle cx="14.5" cy="13" r="2" fill="#000000" />
    </svg>
  );
}

/**
 * Long Position tool icon: 3 horizontal risk/reward levels with circular nodes and upward cue.
 */
export function LongPositionIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <line x1="7" y1="5" x2="21" y2="5" />
      <line x1="3" y1="14" x2="21" y2="14" />
      <line x1="7" y1="19" x2="21" y2="19" />
      <circle cx="5" cy="5" r="2" fill="#000000" />
      <circle cx="5" cy="19" r="2" fill="#000000" />
      <path d="M11 7.2v4.6h3.4" />
    </svg>
  );
}

/**
 * Short Position tool icon: 3 horizontal risk/reward levels with circular nodes and "S" cue.
 */
export function ShortPositionIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <line x1="7" y1="5" x2="21" y2="5" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="7" y1="19" x2="21" y2="19" />
      <circle cx="5" cy="5" r="2" fill="#000000" />
      <circle cx="5" cy="19" r="2" fill="#000000" />
      <path d="M14.1 12.6c0-.7-.7-1.1-1.7-1.1s-1.6.4-1.6 1.1c0 1.4 3.3.6 3.3 2.3 0 .7-.7 1.1-1.7 1.1s-1.7-.4-1.7-1.1" />
    </svg>
  );
}

export function TextToolIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M5 6.5V5h14v1.5" />
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="9" y1="19" x2="15" y2="19" />
    </svg>
  );
}

export function BrushIcon({ className = 'h-6 w-6', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M18.8 3.6a2.1 2.1 0 0 1 2.9 2.9L11.8 16.4l-4.2-4.2 11.2-8.6Z" />
      <path d="M7.6 12.2c-2.2.3-3.8 1.9-4.1 4.1-.2 1.4-.9 2.6-2 3.4 2.8.8 5.9-.1 7.6-2.1.6-.7 1-1.6 1.2-2.5" />
    </svg>
  );
}

export function HighlighterIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="m9 11-6 6v3h9l3-3" />
      <path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
    </svg>
  );
}

export function ArrowMarkerIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M5 17 13.5 8.5 11 6l8.5-1.5L18 13l-2.5-2.5L7 19Z" />
    </svg>
  );
}

export function ArrowToolIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <line x1="6.8" y1="17.2" x2="18.8" y2="5.2" />
      <polyline points="12.5 5.2 18.8 5.2 18.8 11.5" />
      <circle cx="5.2" cy="18.8" r="2.2" fill="#000000" />
    </svg>
  );
}

export function PathIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M5.6 15.6 8.5 11.4" />
      <path d="M10.6 11.4 13 14.6" />
      <path d="M15.1 14.4 19.6 7.4" />
      <polyline points="15.5 7.4 19.6 7.4 19.6 11.5" />
      <circle cx="4.4" cy="17" r="1.9" fill="#000000" />
      <circle cx="9.5" cy="9.9" r="1.9" fill="#000000" />
      <circle cx="14.1" cy="15.9" r="1.9" fill="#000000" />
    </svg>
  );
}

export function CircleIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" />
      <circle cx="17.3" cy="6.7" r="1.9" fill="#000000" />
    </svg>
  );
}

export function EllipseIcon({ className = 'h-5 w-5', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <ellipse cx="12" cy="12" rx="8.2" ry="5.4" />
      <circle cx="3.8" cy="12" r="1.7" fill="#000000" />
      <circle cx="20.2" cy="12" r="1.7" fill="#000000" />
      <circle cx="12" cy="6.6" r="1.7" fill="#000000" />
    </svg>
  );
}

/**
 * Diagonal ruler icon matching TradingView's Measure tool.
 */
export function MeasureIcon({ className = 'h-6 w-6', ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <path d="M16.8 2.8 21.2 7.2 7.2 21.2 2.8 16.8Z" />
      <line x1="14.2" y1="5.4" x2="16.4" y2="7.6" />
      <line x1="11.4" y1="8.2" x2="13.0" y2="9.8" />
      <line x1="8.6" y1="11.0" x2="10.8" y2="13.2" />
      <line x1="5.8" y1="13.8" x2="7.4" y2="15.4" />
    </svg>
  );
}

export type ToolIconComponent = ComponentType<SVGProps<SVGSVGElement>>;

export interface DrawableToolMeta {
  id: DrawableToolType;
  label: string;
  Icon: ToolIconComponent;
}

export const DRAWABLE_TOOL_META: Record<DrawableToolType, DrawableToolMeta> = {
  trendline: { id: 'trendline', label: 'Lines', Icon: LinesIcon },
  vertical_line: { id: 'vertical_line', label: 'Vertical Line', Icon: VerticalLineIcon },
  rectangle: { id: 'rectangle', label: 'Rectangle', Icon: RectangleToolIcon },
  fib_retracement: { id: 'fib_retracement', label: 'Fib Trace', Icon: FibTraceIcon },
  fib_extension: { id: 'fib_extension', label: 'Fibonacci Extension', Icon: FibExtensionIcon },
  long_position: { id: 'long_position', label: 'Long position', Icon: LongPositionIcon },
  short_position: { id: 'short_position', label: 'Short position', Icon: ShortPositionIcon },
  text: { id: 'text', label: 'Text Annotation', Icon: TextToolIcon },
  brush: { id: 'brush', label: 'Brush', Icon: BrushIcon },
  highlighter: { id: 'highlighter', label: 'Highlighter', Icon: HighlighterIcon },
  arrow_marker: { id: 'arrow_marker', label: 'Arrow marker', Icon: ArrowMarkerIcon },
  arrow: { id: 'arrow', label: 'Arrow', Icon: ArrowToolIcon },
  path: { id: 'path', label: 'Path', Icon: PathIcon },
  circle: { id: 'circle', label: 'Circle', Icon: CircleIcon },
  ellipse: { id: 'ellipse', label: 'Ellipse', Icon: EllipseIcon },
};
