import { ChartCanvas } from '../../chart/ChartCanvas';
import { AuthModal } from '../auth/AuthModal';
import { ProfileAvatarModal } from '../auth/ProfileAvatarModal';
import { ChartSettingsModal } from '../chart/ChartSettingsModal';
import { OhlcHud } from '../chart/OhlcHud';
import { IndicatorEditorModal } from '../indicators/IndicatorEditorModal';
import { IndicatorModal } from '../indicators/IndicatorModal';
import { InstrumentSearchModal } from '../watchlist/InstrumentSearchModal';
import { BottomStatusBar } from './BottomStatusBar';
import { LeftToolbar } from './LeftToolbar';
import { RightSidebar } from './RightSidebar';
import { TopToolbar } from './TopToolbar';

export function TerminalShell() {
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-black text-[#d1d4dc]">
      <TopToolbar />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <LeftToolbar />

        <main className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
          <ChartCanvas />
          <OhlcHud />
        </main>

        <RightSidebar />
      </div>

      <BottomStatusBar />

      <ChartSettingsModal />
      <InstrumentSearchModal />
      <IndicatorModal />
      <IndicatorEditorModal />
      <AuthModal />
      <ProfileAvatarModal />
    </div>
  );
}
