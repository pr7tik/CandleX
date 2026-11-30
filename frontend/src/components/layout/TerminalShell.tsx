import { TopToolbar } from './TopToolbar';
import { LeftDrawingToolbar } from './LeftDrawingToolbar';
import { RightWatchlistPanel } from './RightWatchlistPanel';
import { BottomStatusBar } from './BottomStatusBar';
import { ChartCanvas } from '../chart/ChartCanvas';

export function TerminalShell() {
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#131722] text-[#d1d4dc]">
      <TopToolbar />
      <main className="flex min-h-0 flex-1 overflow-hidden">
        <LeftDrawingToolbar />
        <ChartCanvas />
        <RightWatchlistPanel />
      </main>
      <BottomStatusBar />
    </div>
  );
}