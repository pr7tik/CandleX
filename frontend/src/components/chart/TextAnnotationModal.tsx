import { useState, useEffect } from 'react';
import { X } from 'lucide-react';

interface TextAnnotationModalProps {
  open: boolean;
  initialText: string;
  onConfirm: (text: string) => void;
  onCancel: () => void;
}

export function TextAnnotationModal({
  open,
  initialText,
  onConfirm,
  onCancel,
}: TextAnnotationModalProps) {
  const [text, setText] = useState(initialText);

  useEffect(() => {
    if (open) setText(initialText);
  }, [open, initialText]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = text.trim();
          if (trimmed) onConfirm(trimmed);
        }}
        className="w-full max-w-sm rounded-lg border border-[#2a2e39] bg-[#1e222d] text-[#d1d4dc] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#2a2e39] px-4 py-2.5">
          <span className="text-xs font-semibold">Text Annotation</span>
          <button
            type="button"
            onClick={onCancel}
            className="rounded p-1 text-[#787b86] hover:bg-[#2a2e39] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter chart note..."
            autoFocus
            className="w-full rounded border border-[#2a2e39] bg-[#131722] px-3 py-2 text-xs text-white outline-none focus:border-[#2962ff]"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-[#2a2e39] px-4 py-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded px-3 py-1.5 text-xs text-[#9598a1] hover:bg-[#2a2e39]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded bg-[#2962ff] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1e53e5]"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}