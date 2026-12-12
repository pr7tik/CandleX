import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronRight,
  Home,
  Layers,
  LogIn,
  LogOut,
  Moon,
  Settings,
  User,
} from 'lucide-react';
import { useChartStore } from '../../stores/useChartStore';
import { useDrawingStore } from '../../stores/useDrawingStore';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { resolveAvatarSrc } from '../../utils/avatars';

export function ProfileMenu() {
  const user = useLayoutStore((s) => s.user);
  const setShowHome = useLayoutStore((s) => s.setShowHome);
  const setAuthModalOpen = useLayoutStore((s) => s.setAuthModalOpen);
  const setProfileModalOpen = useLayoutStore((s) => s.setProfileModalOpen);
  const logout = useLayoutStore((s) => s.logout);

  const theme = useChartStore((s) => s.settings.theme);
  const setTheme = useChartStore((s) => s.setTheme);
  const setSettingsModalOpen = useChartStore((s) => s.setSettingsModalOpen);

  const objectsPanelOpen = useDrawingStore((s) => s.objectsPanelOpen);
  const setObjectsPanelOpen = useDrawingStore((s) => s.setObjectsPanelOpen);

  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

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

  const avatarSrc = user ? resolveAvatarSrc(user.avatarUrl) : null;
  const isDark = theme === 'dark';

  return (
    <div className="relative flex items-center" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        data-testid="profile-menu-trigger"
        title={user ? `Account: ${user.userId}` : 'Guest Menu & Sign In'}
        className="relative flex h-8 w-8 items-center justify-center rounded-full border border-[#2c2c36] bg-[#141418] transition-all hover:border-[#4b5563] hover:ring-2 hover:ring-[#2962ff]/40"
      >
        {avatarSrc ? (
          <img
            src={avatarSrc}
            alt={user?.userId ?? 'Profile'}
            className="h-7 w-7 rounded-full object-cover"
            draggable={false}
          />
        ) : (
          <User className="h-4 w-4 text-[#9ca3af]" />
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-2 z-50 w-72 rounded-xl border border-[#2a2e39] bg-[#1e222d] py-2 shadow-2xl text-[#d1d4dc]">
          {/* Header Branding */}
          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-[#2a2e39]">
            <img
              src="/assets/candlex-logo.png"
              alt="CandleX"
              className="h-6 w-6 object-contain"
              draggable={false}
            />
            <span className="text-base font-bold tracking-tight text-white">CandleX</span>
          </div>

          {user ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setProfileModalOpen(true);
                }}
                className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-[#2a2e39]/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={avatarSrc!}
                    alt={user.userId}
                    className="h-8 w-8 rounded-full object-cover border border-[#363a45]"
                    draggable={false}
                  />
                  <span className="text-sm font-semibold text-white truncate">{user.userId}</span>
                </div>
                <ChevronRight className="h-4 w-4 text-[#787b86] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setProfileModalOpen(true);
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#2a2e39]/60 transition-colors"
              >
                <Camera className="h-4 w-4 text-[#9ca3af]" />
                <span>Change avatar</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setAuthModalOpen(true, 'login');
              }}
              className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#2a2e39]/60 transition-colors"
            >
              <span className="flex items-center gap-3">
                <LogIn className="h-4 w-4 text-[#38bdf8]" />
                <span>Sign in / Sign up</span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#787b86]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowHome(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#2a2e39]/60 transition-colors"
          >
            <Home className="h-4 w-4 text-[#9ca3af]" />
            <span>Home</span>
          </button>

          <div className="my-1.5 border-t border-[#2a2e39]" />

          {/* Dark Theme Switch */}
          <button
            type="button"
            onClick={() => setTheme(isDark ? 'light' : 'dark')}
            className="w-full flex items-center justify-between px-4 py-2.5 text-sm hover:bg-[#2a2e39]/60 transition-colors"
          >
            <span className="flex items-center gap-3">
              <Moon className="h-4 w-4 text-[#9ca3af]" />
              <span>Dark theme</span>
            </span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                isDark ? 'bg-[#d1d4dc]' : 'bg-[#363a45]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                  isDark ? 'translate-x-4.5 bg-[#131722]' : 'translate-x-1 bg-white'
                }`}
              />
            </span>
          </button>

          {/* Drawings Panel Switch */}
          <button
            type="button"
            onClick={() => setObjectsPanelOpen(!objectsPanelOpen)}
            className="w-full flex items-center justify-between px-4 py-2.5 text-sm hover:bg-[#2a2e39]/60 transition-colors"
          >
            <span className="flex items-center gap-3">
              <Layers className="h-4 w-4 text-[#9ca3af]" />
              <span>Drawings panel</span>
            </span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                objectsPanelOpen ? 'bg-[#d1d4dc]' : 'bg-[#363a45]'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full transition-transform ${
                  objectsPanelOpen ? 'translate-x-4.5 bg-[#131722]' : 'translate-x-1 bg-white'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setSettingsModalOpen(true);
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm hover:bg-[#2a2e39]/60 transition-colors"
          >
            <Settings className="h-4 w-4 text-[#9ca3af]" />
            <span>Chart settings</span>
          </button>

          {user && (
            <>
              <div className="my-1.5 border-t border-[#2a2e39]" />
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-[#f23645] hover:bg-[#f23645]/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Log out</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
