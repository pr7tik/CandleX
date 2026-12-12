import { useState } from 'react';
import { useChartStore } from '../../stores/useChartStore';
import { ChartCanvas } from '../../chart/ChartCanvas';
import { AuthModal } from '../auth/AuthModal';
import { ProfileAvatarModal } from '../auth/ProfileAvatarModal';
import { ChartSettingsModal } from '../chart/ChartSettingsModal';
import { MobileDrawingsSheet } from '../chart/MobileDrawingsSheet';
import { OhlcHud } from '../chart/OhlcHud';
import { IndicatorModal } from '../indicators/IndicatorModal';
import { InstrumentSearchModal } from '../watchlist/InstrumentSearchModal';
import { BottomStatusBar } from './BottomStatusBar';
import { LeftToolbar } from './LeftToolbar';
import { MobileBottomBar } from './MobileBottomBar';
import { RightSidebar } from './RightSidebar';
import { TopToolbar } from './TopToolbar';

export function TerminalShell() {
  const theme = useChartStore((s) => s.settings.theme);
  const [mobileDrawingsOpen, setMobileDrawingsOpen] = useState(false);

  return (
    <div
      data-theme={theme}
      className={`flex h-dvh w-screen flex-col overflow-hidden ${
        theme === 'light' ? 'bg-white text-slate-900' : 'bg-black text-[#d1d4dc]'
      }`}
    >
      <TopToolbar />

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <LeftToolbar />

        <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          <ChartCanvas />
          <OhlcHud />
        </main>

        <RightSidebar />
      </div>

      <BottomStatusBar />
      <MobileBottomBar
        drawingsOpen={mobileDrawingsOpen}
        onToggleDrawings={() => setMobileDrawingsOpen((prev) => !prev)}
      />

      <MobileDrawingsSheet
        open={mobileDrawingsOpen}
        onClose={() => setMobileDrawingsOpen(false)}
      />
      <ChartSettingsModal />
      <InstrumentSearchModal />
      <IndicatorModal />
      <AuthModal />
      <ProfileAvatarModal />
    </div>
  );
}
