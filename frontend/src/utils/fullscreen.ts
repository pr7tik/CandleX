import { useCallback, useEffect, useState } from 'react';

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function isDocumentFullscreen(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitDocument;
  return Boolean(doc.fullscreenElement ?? doc.webkitFullscreenElement);
}

export function enterDocumentFullscreen(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement as WebkitElement;
  if (typeof root.requestFullscreen === 'function') {
    void Promise.resolve(root.requestFullscreen()).catch(() => {});
  } else if (typeof root.webkitRequestFullscreen === 'function') {
    try {
      void Promise.resolve(root.webkitRequestFullscreen()).catch(() => {});
    } catch {
      // Ignore unsupported mobile fullscreen errors
    }
  }
}

export function exitDocumentFullscreen(): void {
  if (typeof document === 'undefined') return;
  const doc = document as WebkitDocument;
  if (typeof doc.exitFullscreen === 'function') {
    void Promise.resolve(doc.exitFullscreen()).catch(() => {});
  } else if (typeof doc.webkitExitFullscreen === 'function') {
    try {
      void Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
    } catch {
      // Ignore unsupported mobile fullscreen errors
    }
  }
}

export function toggleDocumentFullscreen(): void {
  if (isDocumentFullscreen()) {
    exitDocumentFullscreen();
  } else {
    enterDocumentFullscreen();
  }
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(isDocumentFullscreen);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFullscreenChange = () => {
      setIsFullscreen(isDocumentFullscreen());
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  const enterFullscreen = useCallback(() => {
    enterDocumentFullscreen();
  }, []);

  const exitFullscreen = useCallback(() => {
    exitDocumentFullscreen();
  }, []);

  const toggleFullscreen = useCallback(() => {
    toggleDocumentFullscreen();
  }, []);

  return {
    isFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
