"use client";

import { useEffect } from "react";

// UI deterrent only: public image bytes and URLs remain accessible in a browser.
// Never block DevTools shortcuts, page-wide context menus, or text selection.
export default function PublicImageProtection() {
  useEffect(() => {
    const protectedImage = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (/^\/(?:admin|vendor)(?:\/|$)/.test(window.location.pathname)) return false;
      const image = target.closest("img");
      return Boolean(image && !image.closest('[data-slbi-image-save="allow"],[contenteditable="true"]'));
    };
    const prevent = (event: Event) => {
      if (protectedImage(event.target)) event.preventDefault();
    };
    document.addEventListener("contextmenu", prevent, true);
    document.addEventListener("dragstart", prevent, true);
    return () => {
      document.removeEventListener("contextmenu", prevent, true);
      document.removeEventListener("dragstart", prevent, true);
    };
  }, []);
  return null;
}
