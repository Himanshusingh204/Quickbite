/** Get the app: install from the browser, download a shortcut, or download any installer the owner has added. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { PiAppleLogo, PiWindowsLogo, PiLinuxLogo, PiAndroidLogo, PiDeviceMobile, PiDownloadSimple, PiCheckCircle, PiAppWindow } from "react-icons/pi";
import { api, API_URL } from "../lib/api.js";
import { install, installOffer, subscribeInstall } from "../lib/install.js";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";

const esc = v => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** A one-line web page that opens the dashboard. Browsers block .url and .desktop downloads, but not this. */
const shortcutPage = (name, url) => `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><meta http-equiv="refresh" content="0; url=${esc(url)}"><a href="${esc(url)}">Open ${esc(name)}</a>\n`;
const COMPUTERS = ["windows", "mac", "linux"];

const DEVICES = [
  { id: "windows", label: "Windows", Icon: PiWindowsLogo, files: /\.(exe|msi)$/i, steps: ["Open this page in Edge or Chrome.", "Press Install app, or use the browser menu and choose Install.", "It opens in its own window and can be pinned to the taskbar."] },
  { id: "mac", label: "Mac", Icon: PiAppleLogo, files: /\.dmg$/i, steps: ["Open this page in Chrome or Edge. In Safari, choose File, then Add to Dock.", "Press Install app.", "Find it in your Applications and keep it in the Dock."] },
  { id: "linux", label: "Linux", Icon: PiLinuxLogo, files: /\.(appimage|deb)$/i, steps: ["Open this page in Chrome or Chromium.", "Press Install app.", "It appears in your application menu."] },
  { id: "android", label: "Android", Icon: PiAndroidLogo, files: /\.apk$/i, steps: ["Open this page in Chrome on your phone.", "Press Install app, or open the menu and choose Add to Home screen.", "Open it from your home screen like any app."] },
  { id: "ios", label: "iPhone", Icon: PiDeviceMobile, files: /(?!)/, steps: ["Open this page in Safari.", "Tap the Share button.", "Choose Add to Home Screen, then Add."] },
];

function detect() {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (ua.includes("android")) return "android";
  if (ua.includes("mac")) return "mac";
  return ua.includes("linux") ? "linux" : "windows";
}

export default function Download() {
  const { settings } = useApp();
  const [selected, setSelected] = useState(detect);
  const [files, setFiles] = useState([]);
  const [code, setCode] = useState(null);
  const [done, setDone] = useState("");
  const offer = useSyncExternalStore(subscribeInstall, installOffer);
  const device = DEVICES.find(d => d.id === selected);
  const own = files.filter(f => device.files.test(f.name));

  useEffect(() => {
    api("/downloads").then(list => setFiles(Array.isArray(list) ? list : [])).catch(() => setFiles([]));
    // A code that says "localhost" would not open on a phone, so it is not shown
    api("/qr?path=/download").then(c => { if (!/\/\/(localhost|127\.)/.test(c.url)) setCode(c); }).catch(() => {});
  }, []);

  const shortcut = () => {
    const name = `${settings.name.replace(/[^\p{L}\p{N} _-]/gu, "") || "Restaurant"} dashboard.html`;
    const body = shortcutPage(settings.name, `${window.location.origin}/admin`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([body], { type: "text/html" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setDone(`${name} is in your downloads. Move it to your desktop.`);
  };

  return (
    <div className="get">
      <section className="get-hero">
        <div className="wrap get-hero-grid">
          <div className="get-say">
            <h1>Your restaurant, on every screen</h1>
            <p>Install {settings.name} on the counter computer and the phones you already use.</p>
            <div className="get-actions">
              {offer
                ? <button type="button" className="btn marigold" onClick={async () => { if (await install()) setDone("Installed. Look for it with your other apps."); }}><PiAppWindow aria-hidden="true" /> Install app</button>
                : <a className="btn marigold" href="#devices"><PiDownloadSimple aria-hidden="true" /> Get the app</a>}
              <Link className="btn ghost" to="/admin">Open dashboard</Link>
            </div>
          </div>
          <div className="get-shots">
            <img className="get-desk" src="/screens/desktop.jpg" width="1280" height="800" alt="The dashboard's dish list on a computer" />
            <img className="get-phone" src="/screens/phone.jpg" width="390" height="780" alt="The menu on a phone" />
          </div>
        </div>
      </section>

      <section className="wrap pad" id="devices" aria-labelledby="get-title">
        <h2 id="get-title">Choose your device</h2>
        <div className="get-tabs" role="tablist" aria-label="Device">
          {DEVICES.map(({ id, label, Icon }) => (
            <button type="button" key={id} role="tab" aria-selected={selected === id} onClick={() => { setSelected(id); setDone(""); }}><Icon aria-hidden="true" /> {label}</button>
          ))}
        </div>
        <div className="get-panel" role="tabpanel" key={selected}>
          <ol>{device.steps.map(step => <li key={step}>{step}</li>)}</ol>
          <div className="get-files">
            {offer && <button type="button" className="btn" onClick={() => install()}><PiAppWindow aria-hidden="true" /> Install app</button>}
            {own.map(f => (
              <a key={f.name} className="btn" href={`${API_URL.replace(/\/api$/, "")}/downloads/${encodeURIComponent(f.name)}`} download onClick={() => setDone(`Downloading ${f.name}.`)}>
                <PiDownloadSimple aria-hidden="true" /> {f.name} ({f.mb} MB)
              </a>
            ))}
            {COMPUTERS.includes(selected) && <button type="button" className="btn ghost" onClick={shortcut}><PiDownloadSimple aria-hidden="true" /> Download desktop shortcut</button>}
            <p className="get-done" role="status">{done && <><PiCheckCircle aria-hidden="true" /> {done}</>}</p>
          </div>
        </div>
        {code && <div className="get-qr"><img src={code.qr} alt="QR code that opens this page" width="140" height="140" /><p>On a computer? Scan this with your phone to install it there.</p></div>}
      </section>
    </div>
  );
}
