import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Edit2, Plus, Save, Trash2 } from 'lucide-react';
import { useLayoutStore } from '../../stores/useLayoutStore';

export function LayoutMenu() {
  const user = useLayoutStore((s) => s.user);
  const layouts = useLayoutStore((s) => s.layouts);
  const activeLayoutId = useLayoutStore((s) => s.activeLayoutId);
  const layoutsLoading = useLayoutStore((s) => s.layoutsLoading);
  const layoutError = useLayoutStore((s) => s.layoutError);
  const lastSavedAt = useLayoutStore((s) => s.lastSavedAt);
  const setAuthModalOpen = useLayoutStore((s) => s.setAuthModalOpen);
  const createLayout = useLayoutStore((s) => s.createLayout);
  const saveActiveLayout = useLayoutStore((s) => s.saveActiveLayout);
  const loadLayout = useLayoutStore((s) => s.loadLayout);
  const renameLayout = useLayoutStore((s) => s.renameLayout);
  const deleteLayout = useLayoutStore((s) => s.deleteLayout);

  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [showSavedPill, setShowSavedPill] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!lastSavedAt) return;
    setShowSavedPill(true);
    const timer = window.setTimeout(() => setShowSavedPill(false), 2000);
    return () => window.clearTimeout(timer);
  }, [lastSavedAt]);

  useEffect(() => {
    if (!user && open) {
      setOpen(false);
    }
  }, [user, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const activeLayout = layouts.find((l) => l.id === activeLayoutId) ?? null;

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const created = await createLayout(trimmed);
    if (created) setNewName('');
  };

  const handleRenameSubmit = async (id: string) => {
    const trimmed = renameValue.trim();
    if (!trimmed) return;
    const ok = await renameLayout(id, trimmed);
    if (ok) setRenamingId(null);
  };

  return (
    <div className="relative flex items-center gap-1" ref={menuRef}>
      <button
        type="button"
        onClick={() => {
          if (!user) {
            setOpen(false);
            setAuthModalOpen(true);
            return;
          }
          setOpen((v) => !v);
        }}
        data-testid="layouts-trigger"
        title={user ? 'Saved Chart Layouts' : 'Sign in to save & switch Chart Layouts'}
        className={`inline-flex h-8 items-center justify-center gap-1 rounded-md px-1.5 text-sm font-medium transition-colors ${
          open || activeLayout
            ? 'bg-[#24242b] text-white'
            : 'text-[#d1d4dc] hover:bg-[#16161a] hover:text-white'
        }`}
      >
        <Save className="h-4 w-4" />
        <span className="hidden md:inline max-w-[110px] truncate">
          {activeLayout ? activeLayout.name : 'Layouts'}
        </span>
        <ChevronDown className="hidden sm:inline h-3.5 w-3.5 opacity-70" />
      </button>

      {open && user && (
        <div className="absolute right-0 top-full mt-1.5 z-40 w-72 rounded-xl border border-[#2a2e39] bg-[#131722] p-2.5 shadow-2xl text-[#d1d4dc]">
          <div className="flex items-center justify-between px-1 pb-2 border-b border-[#2a2e39]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">Saved Layouts</span>
              {showSavedPill && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                  Saved
                </span>
              )}
            </div>
            {activeLayout && (
              <button
                type="button"
                disabled={layoutsLoading}
                onClick={() => void saveActiveLayout()}
                className="inline-flex items-center gap-1 rounded bg-[#2962ff] px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-[#1e53e5] disabled:opacity-50"
              >
                <Save className="h-3 w-3" />
                Save
              </button>
            )}
          </div>

          {layoutError && (
            <div className="mt-2 rounded bg-[#ef4444]/15 px-2 py-1 text-[11px] text-[#fca5a5]">
              {layoutError}
            </div>
          )}

          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleCreate();
              }}
              placeholder="New layout name..."
              className="flex-1 rounded-md border border-[#2a2e39] bg-[#0b0e14] px-2.5 py-1 text-xs text-white outline-none focus:border-[#2962ff]"
            />
            <button
              type="button"
              disabled={layoutsLoading || !newName.trim()}
              onClick={() => void handleCreate()}
              className="inline-flex items-center gap-1 rounded-md bg-[#1e222d] px-2 py-1 text-xs font-medium text-white hover:bg-[#2a2e39] disabled:opacity-40"
              title="Create new layout from current chart"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2 max-h-56 overflow-y-auto space-y-1">
            {layouts.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#787b86]">
                No saved layouts yet.
              </p>
            ) : (
              layouts.map((l) => (
                <div
                  key={l.id}
                  className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1.5 text-xs ${
                    l.id === activeLayoutId
                      ? 'bg-[#2962ff]/15 text-white'
                      : 'hover:bg-[#1e222d]'
                  }`}
                >
                  {renamingId === l.id ? (
                    <div className="flex flex-1 items-center gap-1">
                      <input
                        type="text"
                        value={renameValue}
                        onChange={(e) => setRenameValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void handleRenameSubmit(l.id);
                          if (e.key === 'Escape') setRenamingId(null);
                        }}
                        autoFocus
                        className="flex-1 rounded border border-[#2962ff] bg-[#0b0e14] px-1.5 py-0.5 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => void handleRenameSubmit(l.id)}
                        className="p-0.5 text-[#10b981] hover:text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => void loadLayout(l.id).then((ok) => ok && setOpen(false))}
                        className="flex-1 text-left truncate"
                      >
                        <div className="font-medium truncate">{l.name}</div>
                        <div className="text-[10px] text-[#787b86]">
                          {l.instrument} · {l.timeframe}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(l.id);
                          setRenameValue(l.name);
                        }}
                        className="p-1 text-[#787b86] hover:text-white"
                        title="Rename layout"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteLayout(l.id)}
                        className="p-1 text-[#787b86] hover:text-[#ef4444]"
                        title="Delete layout"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
