import { Component, type ErrorInfo, type ReactNode } from 'react';
import { TerminalShell } from './components/layout/TerminalShell';

interface ErrorBoundaryState {
  error: Error | null;
}

class TerminalErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ChartFlow UI Error:', error, info);
  }

  public render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#131722] p-6 text-[#d1d4dc]">
          <div className="max-w-lg rounded-lg border border-[#ef5350]/40 bg-[#1e222d] p-5 shadow-xl">
            <h1 className="mb-2 text-sm font-semibold text-[#ef5350]">
              Terminal Render Error
            </h1>
            <p className="mb-4 font-mono text-xs text-[#b2b5be]">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded bg-[#2962ff] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1e53e5]"
            >
              Reload Terminal
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export function App() {
  return (
    <TerminalErrorBoundary>
      <TerminalShell />
    </TerminalErrorBoundary>
  );
}

export default App;