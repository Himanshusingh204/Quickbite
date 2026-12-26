/** Adds "in" to every .reveal element as it scrolls into view. Content stays visible without JavaScript support. */
import { useEffect } from "react";

export function useReveal(dep) {
  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    const watch = () => document.querySelectorAll(".reveal:not(.in)").forEach(el => { el.classList.add("armed"); io.observe(el); });
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [dep]);
}
