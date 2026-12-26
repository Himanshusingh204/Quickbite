import { useEffect, useState } from "react";
import { PiArrowUp } from "react-icons/pi";

/** Appears once the visitor is well down the page. Watches a marker instead of listening to scroll. */
export function ToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const marker = document.createElement("div");
    marker.style.cssText = "position:absolute;top:0;left:0;width:1px;height:140vh;pointer-events:none";
    document.body.appendChild(marker);
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting));
    io.observe(marker);
    return () => { io.disconnect(); marker.remove(); };
  }, []);
  if (!show || window.location.pathname === "/order") return null;
  return <button className="icon-btn to-top" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}><PiArrowUp size={20} aria-hidden="true" /></button>;
}
