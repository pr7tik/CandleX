export interface DefaultAvatarPreset {
  id: string;
  label: string;
  src: string;
}

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const DEFAULT_AVATARS: DefaultAvatarPreset[] = [
  {
    id: 'preset:aurora',
    label: 'Aurora CX',
    src: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1d4ed8"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><circle cx="60" cy="45" r="20" fill="#fff" fill-opacity="0.92"/><path d="M26 102c5-20 20-30 34-30s29 10 34 30" fill="#fff" fill-opacity="0.92"/></svg>`,
    ),
  },
  {
    id: 'preset:emerald',
    label: 'Bull Jade',
    src: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#047857"/><stop offset="100%" stop-color="#34d399"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><path d="M32 76l18-22 14 12 24-28" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="88" cy="38" r="7" fill="#fff"/></svg>`,
    ),
  },
  {
    id: 'preset:amber',
    label: 'Solar Gold',
    src: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#d97706"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><circle cx="60" cy="60" r="24" fill="#fff" fill-opacity="0.92"/><circle cx="60" cy="60" r="34" stroke="#fff" stroke-opacity="0.45" stroke-width="4" fill="none"/></svg>`,
    ),
  },
  {
    id: 'preset:violet',
    label: 'Neon Pulse',
    src: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6d28d9"/><stop offset="100%" stop-color="#f472b6"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><rect x="34" y="42" width="12" height="40" rx="6" fill="#fff"/><rect x="54" y="28" width="12" height="58" rx="6" fill="#fff"/><rect x="74" y="50" width="12" height="32" rx="6" fill="#fff"/></svg>`,
    ),
  },
  {
    id: 'preset:crimson',
    label: 'Crimson Trader',
    src: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#be123c"/><stop offset="100%" stop-color="#fb7185"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><polygon points="60,26 90,78 30,78" fill="#fff" fill-opacity="0.92"/></svg>`,
    ),
  },
  {
    id: 'preset:obsidian',
    label: 'Obsidian',
    src: svgDataUri(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#111827"/><stop offset="100%" stop-color="#374151"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><circle cx="60" cy="46" r="18" fill="#9ca3af"/><path d="M28 98c5-18 19-28 32-28s27 10 32 28" fill="#9ca3af"/></svg>`,
    ),
  },
];

export function resolveAvatarSrc(avatarUrl: string | null | undefined): string {
  if (!avatarUrl) return DEFAULT_AVATARS[0].src;
  if (avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('/assets/')) {
    return avatarUrl;
  }
  const preset = DEFAULT_AVATARS.find((p) => p.id === avatarUrl);
  return preset ? preset.src : DEFAULT_AVATARS[0].src;
}

/**
 * Center-crops and resizes an uploaded image to 192x192 JPEG data URL
 * so profile images stay lightweight for PostgreSQL and instant rendering.
 */
export function processAvatarUpload(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
