import { useRef, useState, type ChangeEvent } from 'react';
import { Check, Upload, X } from 'lucide-react';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { DEFAULT_AVATARS, processAvatarUpload, resolveAvatarSrc } from '../../utils/avatars';

export function ProfileAvatarModal() {
  const user = useLayoutStore((s) => s.user);
  const open = useLayoutStore((s) => s.profileModalOpen);
  const loading = useLayoutStore((s) => s.authLoading);
  const error = useLayoutStore((s) => s.authError);
  const setOpen = useLayoutStore((s) => s.setProfileModalOpen);
  const updateAvatar = useLayoutStore((s) => s.updateAvatar);

  const [pendingAvatar, setPendingAvatar] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open || !user) return null;

  const selectedAvatar = pendingAvatar ?? user.avatarUrl ?? 'preset:aurora';
  const previewSrc = resolveAvatarSrc(selectedAvatar);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await processAvatarUpload(file);
      setPendingAvatar(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    const ok = await updateAvatar(selectedAvatar);
    if (ok) {
      setPendingAvatar(null);
      setOpen(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-[#2a2e39] bg-[#131722] shadow-2xl text-[#d1d4dc]">
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-white">Profile Avatar · {user.userId}</h2>
          <button
            type="button"
            onClick={() => {
              setPendingAvatar(null);
              setOpen(false);
            }}
            className="rounded p-1 text-[#787b86] hover:bg-[#1e222d] hover:text-white"
            aria-label="Close avatar modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Current Preview + Upload Photo */}
          <div className="flex items-center gap-4">
            <img
              src={previewSrc}
              alt={user.userId}
              className="h-16 w-16 rounded-full object-cover border-2 border-[#2962ff]"
            />
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-white">{user.userId}</div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2a2e39] bg-[#1e222d] px-3 py-1.5 text-xs font-medium text-white hover:border-[#38bdf8] hover:bg-[#262b38]"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload profile image
              </button>
            </div>
          </div>

          {(uploadError || error) && (
            <div className="rounded-lg border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-2 text-xs text-[#fca5a5]">
              {uploadError || error}
            </div>
          )}

          {/* Default Avatars Grid */}
          <div>
            <div className="mb-2 text-xs font-medium text-[#9ca3af]">Default Avatars</div>
            <div className="grid grid-cols-6 gap-2.5">
              {DEFAULT_AVATARS.map((preset) => {
                const isSelected = selectedAvatar === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPendingAvatar(preset.id)}
                    title={preset.label}
                    className={`relative rounded-full p-0.5 transition-transform hover:scale-105 ${
                      isSelected ? 'ring-2 ring-[#2962ff] ring-offset-2 ring-offset-[#131722]' : ''
                    }`}
                  >
                    <img
                      src={preset.src}
                      alt={preset.label}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                    {isSelected && (
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2962ff] text-white">
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setPendingAvatar(null);
                setOpen(false);
              }}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#9ca3af] hover:bg-[#1e222d] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSave()}
              className="rounded-lg bg-[#2962ff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e53e5] disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Avatar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
