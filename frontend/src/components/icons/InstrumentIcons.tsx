import { useId } from 'react';
import type { Instrument } from '@candlex/shared';

function CurrencyFlagCircle({
  code,
  className = 'h-5 w-5',
}: {
  code: string;
  className?: string;
}) {
  const clipId = useId();
  const c = code.toUpperCase();

  return (
    <svg viewBox="0 0 24 24" className={`${className} rounded-full shrink-0`} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="12" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {c === 'USD' && (
          <>
            <rect width="24" height="24" fill="#ffffff" />
            <rect y="0" width="24" height="3.4" fill="#b22234" />
            <rect y="6.8" width="24" height="3.4" fill="#b22234" />
            <rect y="13.6" width="24" height="3.4" fill="#b22234" />
            <rect y="20.4" width="24" height="3.6" fill="#b22234" />
            <rect width="12.5" height="13.6" fill="#3c3b6e" />
            <circle cx="3.2" cy="3.5" r="0.9" fill="#ffffff" />
            <circle cx="6.5" cy="3.5" r="0.9" fill="#ffffff" />
            <circle cx="9.8" cy="3.5" r="0.9" fill="#ffffff" />
            <circle cx="4.8" cy="6.8" r="0.9" fill="#ffffff" />
            <circle cx="8.2" cy="6.8" r="0.9" fill="#ffffff" />
            <circle cx="3.2" cy="10.1" r="0.9" fill="#ffffff" />
            <circle cx="6.5" cy="10.1" r="0.9" fill="#ffffff" />
            <circle cx="9.8" cy="10.1" r="0.9" fill="#ffffff" />
          </>
        )}

        {c === 'EUR' && (
          <>
            <rect width="24" height="24" fill="#003399" />
            <circle cx="12" cy="5.2" r="1" fill="#ffcc00" />
            <circle cx="15.4" cy="6.1" r="1" fill="#ffcc00" />
            <circle cx="17.9" cy="8.6" r="1" fill="#ffcc00" />
            <circle cx="18.8" cy="12" r="1" fill="#ffcc00" />
            <circle cx="17.9" cy="15.4" r="1" fill="#ffcc00" />
            <circle cx="15.4" cy="17.9" r="1" fill="#ffcc00" />
            <circle cx="12" cy="18.8" r="1" fill="#ffcc00" />
            <circle cx="8.6" cy="17.9" r="1" fill="#ffcc00" />
            <circle cx="6.1" cy="15.4" r="1" fill="#ffcc00" />
            <circle cx="5.2" cy="12" r="1" fill="#ffcc00" />
            <circle cx="6.1" cy="8.6" r="1" fill="#ffcc00" />
            <circle cx="8.6" cy="6.1" r="1" fill="#ffcc00" />
          </>
        )}

        {c === 'GBP' && (
          <>
            <rect width="24" height="24" fill="#012169" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#ffffff" strokeWidth="4.5" />
            <path d="M0 0 L24 24 M24 0 L0 24" stroke="#c8102e" strokeWidth="2.2" />
            <path d="M12 0 V24 M0 12 H24" stroke="#ffffff" strokeWidth="6.5" />
            <path d="M12 0 V24 M0 12 H24" stroke="#c8102e" strokeWidth="3.8" />
          </>
        )}

        {c === 'JPY' && (
          <>
            <rect width="24" height="24" fill="#ffffff" />
            <circle cx="12" cy="12" r="6" fill="#bc002d" />
          </>
        )}

        {c === 'AUD' && (
          <>
            <rect width="24" height="24" fill="#00008b" />
            <rect width="12" height="12" fill="#012169" />
            <path d="M0 0 L12 12 M12 0 L0 12" stroke="#ffffff" strokeWidth="2.2" />
            <path d="M6 0 V12 M0 6 H12" stroke="#ffffff" strokeWidth="3.2" />
            <path d="M6 0 V12 M0 6 H12" stroke="#c8102e" strokeWidth="1.8" />
            <circle cx="17.5" cy="6" r="1.1" fill="#ffffff" />
            <circle cx="20" cy="11" r="1" fill="#ffffff" />
            <circle cx="17" cy="17.5" r="1.2" fill="#ffffff" />
            <circle cx="6" cy="17.5" r="1.4" fill="#ffffff" />
          </>
        )}

        {c === 'NZD' && (
          <>
            <rect width="24" height="24" fill="#00247d" />
            <rect width="12" height="12" fill="#012169" />
            <path d="M0 0 L12 12 M12 0 L0 12" stroke="#ffffff" strokeWidth="2.2" />
            <path d="M6 0 V12 M0 6 H12" stroke="#ffffff" strokeWidth="3.2" />
            <path d="M6 0 V12 M0 6 H12" stroke="#c8102e" strokeWidth="1.8" />
            <circle cx="17.5" cy="6.5" r="1.3" fill="#ffffff" />
            <circle cx="17.5" cy="6.5" r="0.8" fill="#cc142b" />
            <circle cx="20" cy="12" r="1.3" fill="#ffffff" />
            <circle cx="20" cy="12" r="0.8" fill="#cc142b" />
            <circle cx="17.5" cy="18" r="1.4" fill="#ffffff" />
            <circle cx="17.5" cy="18" r="0.9" fill="#cc142b" />
          </>
        )}

        {c === 'CAD' && (
          <>
            <rect width="24" height="24" fill="#ffffff" />
            <rect x="0" width="6.2" height="24" fill="#d80621" />
            <rect x="17.8" width="6.2" height="24" fill="#d80621" />
            <path
              d="M12 6.2 L13.2 9.4 L15.8 8.8 L14.5 11.4 L16.2 12.6 L13.8 13.5 L14.2 15.2 L12.5 14.8 L12.5 17.8 H11.5 V14.8 L9.8 15.2 L10.2 13.5 L7.8 12.6 L9.5 11.4 L8.2 8.8 L10.8 9.4 Z"
              fill="#d80621"
            />
          </>
        )}

        {c === 'CHF' && (
          <>
            <rect width="24" height="24" fill="#da291c" />
            <rect x="9.8" y="5.5" width="4.4" height="13" fill="#ffffff" />
            <rect x="5.5" y="9.8" width="13" height="4.4" fill="#ffffff" />
          </>
        )}

        {c === 'INR' && (
          <>
            <rect width="24" height="8" y="0" fill="#ff9933" />
            <rect width="24" height="8" y="8" fill="#ffffff" />
            <rect width="24" height="8" y="16" fill="#138808" />
            <circle cx="12" cy="12" r="2.8" fill="none" stroke="#000080" strokeWidth="1.2" />
          </>
        )}

        {c !== 'USD' &&
          c !== 'EUR' &&
          c !== 'GBP' &&
          c !== 'JPY' &&
          c !== 'AUD' &&
          c !== 'NZD' &&
          c !== 'CAD' &&
          c !== 'CHF' &&
          c !== 'INR' && (
            <>
              <rect width="24" height="24" fill="#232730" />
              <text
                x="12"
                y="15.5"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="9"
                fontWeight="700"
              >
                {c.slice(0, 2)}
              </text>
            </>
          )}
      </g>
    </svg>
  );
}

export function InstrumentAvatar({ inst }: { inst: Instrument }) {
  if (inst.category === 'forex') {
    return (
      <div className="relative h-8 w-8 shrink-0">
        <div className="absolute top-0 right-0 rounded-full ring-1 ring-[#141416]">
          <CurrencyFlagCircle code={inst.quoteCurrency} className="h-5 w-5" />
        </div>
        <div className="absolute bottom-0 left-0 z-10 rounded-full ring-1 ring-[#141416]">
          <CurrencyFlagCircle code={inst.baseCurrency} className="h-5 w-5" />
        </div>
      </div>
    );
  }

  if (inst.baseCurrency === 'XAU' || inst.baseCurrency === 'XAG') {
    const bg = inst.baseCurrency === 'XAU' ? '#df9f00' : '#94a3b8';
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill={bg} />
        <path d="M12.2 10.5h7.6l1.4 4H10.8l1.4-4Z" fill="#ffffff" />
        <path d="M8.4 16.2h6.8l1.2 3.8H7.2l1.2-3.8Z" fill="#ffffff" />
        <path d="M16.8 16.2h6.8l1.2 3.8h-9.2l1.2-3.8Z" fill="#ffffff" />
      </svg>
    );
  }

  if (inst.baseCurrency === 'BTC') {
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="#f7931a" />
        <text
          x="16"
          y="21.5"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="16"
          fontWeight="700"
        >
          ₿
        </text>
      </svg>
    );
  }

  if (inst.baseCurrency === 'ETH') {
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="#627eea" />
        <path d="M16 6.5 10.5 16 16 19.3 21.5 16 16 6.5Z" fill="#ffffff" fillOpacity="0.92" />
        <path d="M16 20.6 10.5 17.3 16 25.5 21.5 17.3 16 20.6Z" fill="#ffffff" fillOpacity="0.78" />
      </svg>
    );
  }

  if (inst.category === 'indices') {
    const label = inst.id.includes('NAS') ? '100' : inst.id.includes('SPX') ? '500' : 'IDX';
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1d4ed8] text-[10px] font-bold text-white">
        {label}
      </div>
    );
  }

  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#222228] text-[10px] font-bold text-white">
      {inst.baseCurrency.slice(0, 3)}
    </div>
  );
}

export function OandaBadge() {
  return (
    <div className="hidden sm:flex items-center gap-2 pl-2">
      <span className="text-xs font-medium tracking-wide text-[#a3a6b0]">OANDA</span>
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#001f4d" />
        <path
          d="M5.5 12h2.2l1.6 3.8 2.4-7.6 1.7 5.2 1.2-1.4H18.5"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
