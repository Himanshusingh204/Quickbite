/** Install / Download page — inspired by clean OS-first installers: auto-detects OS, live step switcher, vibrant "Every device" bento grid & desktop preview. */
import { useEffect, useState } from "react";
import {
  PiAppleLogo,
  PiWindowsLogo,
  PiLinuxLogo,
  PiAndroidLogo,
  PiDeviceMobile,
  PiDownloadSimple,
  PiShieldCheck,
  PiCheckCircle,
  PiShareNetwork,
  PiTerminalWindow,
  PiPrinter,
  PiWifiSlash,
  PiSparkle,
} from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";

const RELEASES_URL = "https://github.com/Himanshusingh204/restaurant-menu/releases/latest";

const OS_LIST = [
  {
    id: "windows",
    label: "Windows",
    Icon: PiWindowsLogo,
    btnText: "Download for Windows",
    meta: "For Windows 10 and 11 · ~10 MB (.msi / .exe)",
    href: RELEASES_URL,
    cardTone: "tone-win",
    cardSub: "For Windows 10 and 11, ~10 MB",
    steps: [
      [PiDownloadSimple, "Download the installer file and open it."],
      [PiShieldCheck, "Windows may warn because the installer isn't signed yet. Click More info, then Run anyway."],
      [PiCheckCircle, "Sign in with your owner account and turn on 2FA."],
    ],
  },
  {
    id: "mac",
    label: "Mac",
    Icon: PiAppleLogo,
    btnText: "Download for Mac",
    meta: "Universal Apple Silicon & Intel · macOS 12+ · ~12 MB (.dmg)",
    href: RELEASES_URL,
    cardTone: "tone-mac",
    cardSub: "Universal .dmg for M1–M4 & Intel Macs",
    steps: [
      [PiDownloadSimple, "Download the .dmg file and drag Jhatpat Bites HQ into Applications."],
      [PiShieldCheck, "First launch on an unsigned build: right-click the app → Open → Open anyway."],
      [PiPrinter, "Connect your counter LAN thermal printer (192.168.x.x:9100) for silent printing."],
    ],
  },
  {
    id: "linux",
    label: "Linux",
    Icon: PiLinuxLogo,
    btnText: "Download for Linux",
    meta: "Ubuntu 22.04+, Debian, Fedora, Arch · ~14 MB (.AppImage / .deb)",
    href: RELEASES_URL,
    cardTone: "tone-linux",
    cardSub: "Portable .AppImage or Debian .deb package",
    steps: [
      [PiDownloadSimple, "Grab the .AppImage (portable) or .deb (Ubuntu/Debian) from Releases."],
      [PiTerminalWindow, "Run chmod +x Jhatpat-Bites-HQ.AppImage && ./Jhatpat-Bites-HQ.AppImage (or sudo apt install ./*.deb)."],
      [PiCheckCircle, "Full POS, ERP, and local LAN printer support works out of the box."],
    ],
  },
  {
    id: "android",
    label: "Android",
    Icon: PiAndroidLogo,
    btnText: "Install on Android",
    meta: "Added from Chrome in three taps · Instant PWA (or Flutter APK)",
    cardTone: "tone-android",
    cardSub: "Added from the browser in three taps, nothing to download",
    steps: [
      [PiAndroidLogo, "Open this website in Chrome on your Android phone."],
      [PiDownloadSimple, "Tap Install Web App below (or ⋮ menu → Install app / Add to Home screen)."],
      [PiCheckCircle, "Enjoy full-screen ordering, saved dishes, and instant QR table scanning."],
    ],
  },
  {
    id: "ios",
    label: "iPhone",
    Icon: PiDeviceMobile,
    btnText: "Add to Home Screen",
    meta: "iOS 15+ · Safari Share Sheet · No App Store needed",
    cardTone: "tone-ios",
    cardSub: "Added from Safari in three taps, nothing to download",
    steps: [
      [PiDeviceMobile, "Open this website in Safari on your iPhone or iPad."],
      [PiShareNetwork, "Tap the Share button at the bottom of Safari."],
      [PiCheckCircle, "Choose Add to Home Screen, then tap Add — ready like a native app."],
    ],
  },
];

function detectOs() {
  if (typeof navigator === "undefined") return "windows";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  if (/mac/.test(ua)) return "mac";
  if (/linux/.test(ua)) return "linux";
  return "windows";
}

export default function Download() {
  const { settings } = useApp();
  const [selected, setSelected] = useState(detectOs);
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = e => { e.preventDefault(); setInstallEvent(e); };
    const onDone = () => { setInstalled(true); setInstallEvent(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onDone);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onDone);
    };
  }, []);

  const installPwa = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  };

  const active = OS_LIST.find(o => o.id === selected) || OS_LIST[0];

  const pickOs = id => {
    setSelected(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="inst-page">
      {/* ── Hero: OS-First Selector + Live Steps + Laptop Mockup ── */}
      <section className="inst-hero">
        <div className="wrap">
          <div className="inst-intro">
            <h1>Get {settings.name} on your device</h1>
            <p className="inst-sub">Free, with the same menu and owner dashboard everywhere. Choose where you want it.</p>
          </div>

          <div className="inst-os-pills" role="tablist" aria-label="Choose your device">
            {OS_LIST.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected === id}
                className={selected === id ? "on" : ""}
                onClick={() => setSelected(id)}
              >
                <Icon aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          <div className="inst-hero-grid">
            <div className="inst-steps-col" role="tabpanel">
              <h2>Install it on {active.label}</h2>
              <ul className="inst-steps">
                {active.steps.map(([Icon, text], i) => (
                  <li key={i}>
                    <span className="inst-step-ic"><Icon aria-hidden="true" /></span>
                    <p>{text}</p>
                  </li>
                ))}
              </ul>
              <div className="inst-cta-row">
                {active.href ? (
                  <a className="btn inst-primary-btn" href={active.href} target="_blank" rel="noopener noreferrer">
                    <PiDownloadSimple aria-hidden="true" /> {active.btnText}
                  </a>
                ) : installEvent ? (
                  <button type="button" className="btn inst-primary-btn" onClick={installPwa}>
                    <PiDownloadSimple aria-hidden="true" /> Install Web App Now
                  </button>
                ) : (
                  <Link className="btn inst-primary-btn" to="/menu">
                    <PiSparkle aria-hidden="true" /> Open Web App
                  </Link>
                )}
                {installed && <span className="inst-ok"><PiCheckCircle aria-hidden="true" /> Installed!</span>}
              </div>
              <p className="inst-meta">{active.meta}</p>
            </div>

            <div className="inst-laptop-wrap" aria-hidden="true">
              <div className="inst-laptop">
                <div className="inst-laptop-screen">
                  <div className="inst-mock-side">
                    <b>{settings.name}</b>
                    <span className="on">Live Orders</span>
                    <span>Tables &amp; QR</span>
                    <span>Menu</span>
                    <span>Inventory</span>
                    <span>GST Bills</span>
                    <span>Reports</span>
                  </div>
                  <div className="inst-mock-main">
                    <div className="inst-mock-banner">
                      <img src="/photos/hero.jpg" alt="" />
                      <span>Kitchen live · 3 active tables</span>
                    </div>
                    <div className="inst-mock-kpis">
                      <div><small>Today</small><b>₹18,450</b></div>
                      <div><small>Orders</small><b>47</b></div>
                      <div><small>Stock</small><b>All OK</b></div>
                    </div>
                    <div className="inst-mock-rows">
                      <div><b>Table 4</b><span>Paneer Tikka ×2, Dal Makhani</span><em>Cooking</em></div>
                      <div><b>Table 2</b><span>Butter Dosa ×3, Masala Chaas</span><em className="rdy">Ready</em></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="inst-laptop-base" />
            </div>
          </div>
        </div>
      </section>

      {/* ── Every Device Bento Grid ── */}
      <section className="wrap pad" aria-labelledby="every-title">
        <h2 id="every-title" className="inst-section-h2">Every device</h2>
        <div className="inst-bento">
          {OS_LIST.map(({ id, label, Icon, cardTone, cardSub, href, btnText }) => (
            <article key={id} className={`inst-tile ${cardTone}`}>
              <span className="inst-tile-ic"><Icon aria-hidden="true" /></span>
              <h3>{label}</h3>
              <p>{cardSub}</p>
              <div className="inst-tile-actions">
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="inst-tile-btn">
                    <PiDownloadSimple aria-hidden="true" /> {btnText}
                  </a>
                ) : (
                  <button type="button" className="inst-tile-btn" onClick={() => pickOs(id)}>
                    Show me how
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── What You See On A Computer ── */}
      <section className="wrap pad inst-preview-sec" aria-labelledby="comp-title">
        <div className="inst-preview-grid">
          <div>
            <h2 id="comp-title" className="inst-section-h2">What you see on a computer</h2>
            <p className="lead">The desktop HQ app has crisp POS, Kitchen Display, GST billing, and ERP inventory — built for a mouse, keyboard shortcuts (<code>Ctrl+K</code>), and silent LAN thermal printers.</p>
            <ul className="inst-features">
              <li><PiPrinter aria-hidden="true" /><span><b>Silent ESC/POS printing</b> — 58mm/80mm receipts &amp; KOTs with zero popup.</span></li>
              <li><PiWifiSlash aria-hidden="true" /><span><b>Resilient offline queue</b> — keeps your work safe when Wi-Fi dips.</span></li>
              <li><PiShieldCheck aria-hidden="true" /><span><b>Private &amp; hardened</b> — 2FA login, hash-chained audit log, LAN-only printers.</span></li>
            </ul>
            <div className="actions">
              <Link className="btn marigold" to="/admin">Preview Owner Dashboard</Link>
              <Link className="btn ghost" to="/menu">Browse the menu</Link>
            </div>
          </div>
          <div className="inst-preview-photo">
            <img src="/photos/shahi-paneer.jpg" alt="Shahi paneer prepared fresh at Jhatpat Bites" loading="lazy" />
          </div>
        </div>
      </section>
    </div>
  );
}
