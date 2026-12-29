/** Privacy-first click-to-load Google Maps embed: prevents blocked telemetry console errors and speeds up mobile load. */
import { useState } from "react";
import { PiMapPin, PiNavigationArrow, PiMapTrifold } from "react-icons/pi";
import { t } from "../lib/i18n.js";

export function MapEmbed({ address, className = "find-map" }) {
  const [loaded, setLoaded] = useState(false);
  const encoded = encodeURIComponent(address);

  if (loaded) {
    return (
      <iframe
        className={className}
        title="Google map of the restaurant"
        src={`https://maps.google.com/maps?q=${encoded}&z=15&output=embed`}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
    );
  }

  return (
    <div className={`${className} map-poster`}>
      <img src="/photos/gallery/courtyard.jpg" alt="" loading="lazy" />
      <div className="map-poster-overlay">
        <span className="map-pin" aria-hidden="true"><PiMapPin /></span>
        <p className="map-addr">{address}</p>
        <div className="map-actions">
          <button type="button" className="btn marigold small" onClick={() => setLoaded(true)}>
            <PiMapTrifold aria-hidden="true" /> {t("Show map")}
          </button>
          <a
            className="btn light small"
            href={`https://www.google.com/maps/dir/?api=1&destination=${encoded}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <PiNavigationArrow aria-hidden="true" /> {t("Get directions")}
          </a>
        </div>
        <small>{t("Map loads only when clicked to protect your privacy.")}</small>
      </div>
    </div>
  );
}
