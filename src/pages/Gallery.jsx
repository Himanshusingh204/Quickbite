/** Photographs that appear nowhere else on the site, with a keyboard-friendly viewer. */
import { PageHead } from "../components/PageHead.jsx";
import { useApp } from "../store/AppStore.jsx";
import { localize } from "../lib/place.js";
import { useRef, useState } from "react";
import { PiX } from "react-icons/pi";
import photos from "../data/gallery.json";

export default function Gallery() {
  const { settings } = useApp();
  const dialog = useRef(null);
  const [open, setOpen] = useState(null);
  const show = p => { setOpen(p); dialog.current.showModal(); };
  return (
    <>
    <PageHead image="/photos/gallery/fort.jpg" title="Gallery"><p>{localize("Food, and Jodhpur, the city we cook it in.", settings)}</p></PageHead>
    <div className="wrap pad">
      <div className="gallery">
        {photos.filter(p => !/fort|courtyard|spices|chai|gulab/.test(p.src)).map(p => (
          <button key={p.src} className="reveal" onClick={() => show(p)}>
            <img src={p.src} alt={p.alt} loading="lazy" decoding="async" width={p.w} height={p.h} />
            <span>{p.alt}</span>
          </button>
        ))}
      </div>
      <dialog ref={dialog} className="viewer" onClick={e => e.target === e.currentTarget && dialog.current.close()} aria-label="Photo viewer">
        {open && <figure><img src={open.src} alt={open.alt} /><figcaption>{open.alt}</figcaption></figure>}
        <button className="viewer-close" onClick={() => dialog.current.close()} aria-label="Close"><PiX size={24} /></button>
      </dialog>
    </div>
    </>
  );
}
