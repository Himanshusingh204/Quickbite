/**
 * App.jsx — root component.
 * Hash-based routing (no router library):
 *   #home (default), #menu, #about, #contact, #dish/<id>, #admin, anything else → 404.
 * The admin dashboard is loaded on demand, so the public site stays small.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { Navbar } from "./components/Navbar.jsx";
import { Footer } from "./components/Footer.jsx";
import Home     from "./pages/Home.jsx";
import MenuPage from "./pages/Menu.jsx";
import About    from "./pages/About.jsx";
import Contact  from "./pages/Contact.jsx";
import Dish     from "./pages/Dish.jsx";
import Privacy  from "./pages/Privacy.jsx";

const AdminPage = lazy(() => import("./admin/AdminPage.jsx"));

const TITLES = {
  home: "Home",
  menu: "Menu",
  about: "About",
  contact: "Contact",
  dish: "Dish",
  privacy: "Privacy",
  admin: "Dashboard",
};

const DESCRIPTIONS = {
  home: "Snacks, main course, Chinese, South Indian, desserts and drinks in Sardarpura, Jodhpur. Call or message to reserve a table.",
  menu: "The full menu: search and filter snacks, main course, Chinese, South Indian, desserts and drinks, with prices in rupees.",
  about: "A neighbourhood kitchen in Sardarpura, Jodhpur. Opening hours, address and how to visit.",
  contact: "Phone, address and opening hours. Send a table request or a message to the restaurant.",
  dish: "A dish from our menu, with its price and description.",
  privacy: "How this site handles the details you send us: reservation and contact forms, cookies and third parties.",
};

/** "#dish/paneer-tikka" → { page: "dish", param: "paneer-tikka" } */
function parseHash() {
  const raw = window.location.hash.replace(/^#/, "");
  if (raw === "") return { page: "home", param: "" };
  const slash = raw.indexOf("/");
  const page = slash === -1 ? raw : raw.slice(0, slash);
  const param = slash === -1 ? "" : decodeURIComponent(raw.slice(slash + 1));
  return { page, param };
}

export default function App() {
  const [route, setRoute] = useState(parseHash);
  const { page, param } = route;
  const known = Object.hasOwn(TITLES, page) && (page !== "dish" || param !== "");

  // Browser back/forward changes the hash; keep state in sync
  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Per-page title and description for search engines and link previews
  useEffect(() => {
    const title = known ? `${TITLES[page]} | Food Menu` : "Page not found | Food Menu";
    const description = (known && DESCRIPTIONS[page]) || DESCRIPTIONS.home;
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", description);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", title);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", description);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page, param, known]);

  // Navigate by page name, e.g. setView("menu") or setView("dish/abc")
  const setView = (target) => {
    window.location.hash = target === "home" ? "" : target;
  };

  return (
    <>
      <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      {page !== "admin" && <Navbar view={page} setView={setView} />}

      <div id="main" tabIndex={-1}>
        {known && page === "home"    && <Home setView={setView} />}
        {known && page === "menu"    && <MenuPage />}
        {known && page === "about"   && <About setView={setView} />}
        {known && page === "contact" && <Contact />}
        {known && page === "dish"    && <Dish id={param} setView={setView} />}
        {known && page === "privacy" && <Privacy setView={setView} />}
        {page === "admin" && (
          <Suspense fallback={<main className="page section"><div className="container"><p>Loading…</p></div></main>}>
            <AdminPage />
          </Suspense>
        )}
        {!known && page !== "admin" && (
          <main className="page section">
            <div className="container empty-state">
              <h2>Page not found</h2>
              <p>The page you are looking for does not exist.</p>
              <button className="btn-red" style={{ marginTop: "24px" }} onClick={() => setView("home")}>Go home</button>
            </div>
          </main>
        )}
      </div>

      {page !== "admin" && <Footer setView={setView} />}
    </>
  );
}
