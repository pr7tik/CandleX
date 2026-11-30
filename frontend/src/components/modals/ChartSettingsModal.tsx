import { RotateCcw, X } from 'lucide-react';
import type { CrosshairLineStyle } from '@charting/shared';
import { useSettingsStore } from '../../stores/settings.store';

export function ChartSettingsModal() {
  const modalOpen = useSettingsStore((s) => s.modalOpen);
  const settings = useSettingsStore((s) => s.settings);
  const setModalOpen = useSettingsStore((s) => s.setModalOpen);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const applyThemePreset = useSettingsStore((s) => s.applyThemePreset);
  const resetDefaults = useSettingsStore((s) => s.resetDefaults);

  if (!modalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-lg border border-[#2a2e39] bg-[#1e222d] text-[#d1d4dc] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-4 py-3">
          <h2 className="text-sm font-semibold">Chart Settings</h2>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="rounded p-1 text-[#787b86] hover:bg-[#2a2e39] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-4 text-xs">
          {/* Theme Presets */}
          <div>
            <label className="mb-1.5 block font-medium text-[#9598a1]">
              Theme Preset
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyThemePreset('dark')}
                className={`rounded border px-3 py-2 font-medium transition-colors ${
                  settings.theme === 'dark'
                    ? 'border-[#2962ff] bg-[#2962ff]/15 text-white'
                    : 'border-[#2a2e39] bg-[#131722] text-[#b2b5be] hover:border-[#3d4352]'
                }`}
              >
                Dark Terminal (Default)
              </button>
              <button
                type="button"
                onClick={() => applyThemePreset('light')}
                className={`rounded border px-3 py-2 font-medium transition-colors ${
                  settings.theme === 'light'
                    ? 'border-[#2962ff] bg-[#2962ff]/15 text-white'
                    : 'border-[#2a2e39] bg-[#131722] text-[#b2b5be] hover:border-[#3d4352]'
                }`}
              >
                Light Chart
              </button>
            </div>
          </div>

          {/* Color Pickers */}
          <div className="grid grid-cols-2 gap-3">
            <ColorField
              label="Bullish Candle"
              value={settings.bullColor}
              onChange={(bullColor) => updateSettings({ bullColor })}
            />
            <ColorField
              label="Bearish Candle"
              value={settings.bearColor}
              onChange={(bearColor) => updateSettings({ bearColor })}
            />
            <ColorField
              label="Background"
              value={settings.bgColor}
              onChange={(bgColor) => updateSettings({ bgColor })}
            />
            <ColorField
              label="Grid Lines"
              value={settings.gridColor}
              onChange={(gridColor) => updateSettings({ gridColor })}
            />
            <ColorField
              label="Scale Text"
              value={settings.textColor}
              onChange={(textColor) => updateSettings({ textColor })}
            />
            <ColorField
              label="Crosshair"
              value={settings.crosshairColor}
              onChange={(crosshairColor) => updateSettings({ crosshairColor })}
            />
          </div>

          {/* Crosshair Line Style */}
          <div>
            <label className="mb-1.5 block font-medium text-[#9598a1]">
              Crosshair Line Style
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['solid', 'dashed', 'dotted'] as CrosshairLineStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => updateSettings({ crosshairStyle: style })}
                  className={`rounded border px-2.5 py-1.5 capitalize transition-colors ${
                    settings.crosshairStyle === style
                      ? 'border-[#2962ff] bg-[#2962ff]/15 text-white'
                      : 'border-[#2a2e39] bg-[#131722] text-[#b2b5be] hover:border-[#3d4352]'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#2a2e39] px-4 py-3">
          <button
            type="button"
            onClick={resetDefaults}
            className="flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs text-[#9598a1] hover:bg-[#2a2e39] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="rounded bg-[#2962ff] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#1e53e5]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex items-center justify-between rounded border border-[#2a2e39] bg-[#131722] px-2.5 py-1.5">
      <span className="text-[#b2b5be]">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] text-[#787b86] uppercase">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
        />
      </div>
    </label>
  );
}