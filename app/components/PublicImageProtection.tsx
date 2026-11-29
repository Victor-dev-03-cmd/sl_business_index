"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// UI deterrent only: public image bytes and URLs remain accessible in a browser.
// Never block DevTools shortcuts, page-wide context menus, or text selection.
export default function PublicImageProtection() {
  const pathname = usePathname();
  useEffect(() => {
    if (!/^\\/(?:admin|vendor)(?:\\/|$)/.test(pathname || "/")) document.body.dataset.slbiPublicImageProtection = "on";
    else delete document.body.dataset.slbiPublicImageProtection;
    return () => { delete document.body.dataset.slbiPublicImageProtection; };
  }, [pathname]);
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
