/** Smooth scroll reveal without heavy MutationObservers or stuck invisible elements. */
import { useEffect } from "react";

export function useReveal(dep) {
  useEffect(() => {
    const els = [...document.querySelectorAll(".reveal:not(.in)")];
    if (!els.length) return;
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach(el => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      entries => entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }),
      { rootMargin: "0px 0px 120px 0px", threshold: 0.01 }
    );
    els.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight + 120) el.classList.add("in");
      else { el.classList.add("armed"); io.observe(el); }
    });
    // Safety net: never leave any section stuck invisible on fast scroll or route changes
    const fallback = setTimeout(() => els.forEach(el => el.classList.add("in")), 900);
    return () => { io.disconnect(); clearTimeout(fallback); };
  }, [dep]);
}
