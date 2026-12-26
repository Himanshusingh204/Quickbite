/** Small path router on the History API: real URLs for search engines, no router library. */
import { useEffect, useState } from "react";

const listeners = new Set();

export function navigate(to) {
  const current = window.location.pathname;
  if (to !== current + window.location.search) window.history.pushState({}, "", to);
  listeners.forEach(fn => fn());
  window.scrollTo(0, 0);
}

export function usePath() {
  // The query is kept in state too, so /menu to /menu?saved=1 redraws
  const here = () => window.location.pathname + window.location.search;
  const [path, setPath] = useState(here);
  useEffect(() => {
    const update = () => setPath(here());
    listeners.add(update);
    window.addEventListener("popstate", update);
    return () => { listeners.delete(update); window.removeEventListener("popstate", update); };
  }, []);
  return path.split("?")[0];
}

export function Link({ to, children, onClick, ...rest }) {
  return (
    <a
      href={to}
      onClick={e => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
