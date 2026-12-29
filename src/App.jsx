/**
 * App.jsx — routes, per-page titles and the shared page frame.
 * The dashboard is loaded on demand, so visitors never download it.
 */
import { t, useLang } from "./lib/i18n.js";
import { Component, Fragment, lazy, Suspense, useEffect } from "react";

class RouteErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="wrap pad" style={{ textAlign: "center", minHeight: "48vh", display: "grid", placeContent: "center", gap: 14 }}>
        <h1>This page didn&apos;t finish loading</h1>
        <p style={{ color: "var(--soft)", margin: "0 auto" }}>A connection hiccup or older browser cache may have interrupted it.</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={() => window.location.reload()}>Reload page</button>
          <a className="btn ghost" href="/">Go home</a>
        </div>
      </section>
    );
  }
}
import { Navbar } from "./components/Navbar.jsx";
import { Footer } from "./components/Footer.jsx";
import { usePath, navigate } from "./lib/router.jsx";
import { useApp } from "./store/AppStore.jsx";
import { useReveal } from "./lib/reveal.js";
import { localize } from "./lib/place.js";
import { ToTop } from "./components/ToTop.jsx";
import { CartBar } from "./components/CartBar.jsx";
import { CommandPalette } from "./components/CommandPalette.jsx";
import Home from "./pages/Home.jsx";
import MenuPage from "./pages/Menu.jsx";
import NotFound from "./pages/NotFound.jsx";
/** A page that is downloaded the first time someone opens it. */
const page_ = (load, name = "default") => lazy(() => load().then(m => ({ default: m[name] })));
const Dish = page_(() => import("./pages/Dish.jsx"));
const Order = page_(() => import("./pages/Order.jsx"));
const Gallery = page_(() => import("./pages/Gallery.jsx"));
const About = page_(() => import("./pages/About.jsx"));
const Contact = page_(() => import("./pages/Contact.jsx"));
const PrintMenu = page_(() => import("./pages/PrintMenu.jsx"));
const Cuisine = page_(() => import("./pages/Cuisine.jsx"));
const Download = page_(() => import("./pages/Download.jsx"));
const policies = () => import("./pages/Policies.jsx"), info = () => import("./pages/Info.jsx"), more = () => import("./pages/More.jsx");
const [Cookies, Cancellation, Accessibility, Allergens, Groups] = ["Cookies", "Cancellation", "Accessibility", "Allergens", "Groups"].map(n => page_(policies, n));
const [Faq, Privacy, Terms, Credits] = ["Faq", "Privacy", "Terms", "Credits"].map(n => page_(info, n));
const [Popular, Budget, Sweets, Visit] = ["Popular", "Budget", "Sweets", "Visit"].map(n => page_(() => import("./pages/Collections.jsx"), n));
const [HowToOrder, Refunds, FoodSafety, Disclaimer, Complaints, SiteMap] = ["HowToOrder", "Refunds", "FoodSafety", "Disclaimer", "Complaints", "SiteMap"].map(n => page_(more, n));
const AdminPage = lazy(() => import("./admin/AdminPage.jsx"));

const PAGES = {
  "": [Home, "Jhatpat Bites | Vegetarian-friendly restaurant in Sardarpura, Jodhpur", "Curries, tandoor, dosas, Indo-Chinese and sweets in Sardarpura, Jodhpur. See the menu and request a table."],
  order: [Order, "Order from your table | Jhatpat Bites", "Scan the QR code on your table to order."],
  menu: [MenuPage, "Menu and prices | Jhatpat Bites, Jodhpur", "The full menu with prices in rupees. Search, filter by cuisine, or show vegetarian dishes only."],
  dish: [Dish, "Dish | Jhatpat Bites, Jodhpur", "A dish from our menu, with its price and description."],
  gallery: [Gallery, "Gallery | Jhatpat Bites, Jodhpur", "Photographs of our food and of Jodhpur around us."],
  about: [About, "About | Jhatpat Bites, Jodhpur", "A neighbourhood kitchen in Sardarpura, Jodhpur, cooking to order."],
  contact: [Contact, "Book a table and contact | Jhatpat Bites, Jodhpur", "Request a table, send a message, and find our address and opening hours."],
  "print-menu": [PrintMenu, "Printable menu | Jhatpat Bites", "The full menu with photographs, ready to print."],
  popular: [Popular, "Popular dishes | Jhatpat Bites, Jodhpur", "The dishes guests ask for most."],
  "under-200": [Budget, "Dishes under ₹200 | Jhatpat Bites, Jodhpur", "Every dish priced at ₹200 or less."],
  "sweets-and-drinks": [Sweets, "Sweets and drinks | Jhatpat Bites, Jodhpur", "Desserts, lassi, coffee and coolers."],
  visit: [Visit, "Visit us | Jhatpat Bites, Jodhpur", "Opening hours, address, map and how to pay."],
  download: [Download, "Download apps | Jhatpat Bites", "Install Jhatpat Bites on your computer or phone."],
  install: [Download, "Install Jhatpat Bites | Every device", "Install Jhatpat Bites on your computer or phone."],
  cookies: [Cookies, "Cookies and storage | Jhatpat Bites", "What this site stores on your device."],
  "cancellation-policy": [Cancellation, "Bookings and cancellations | Jhatpat Bites", "How to change or cancel a table request."],
  accessibility: [Accessibility, "Accessibility | Jhatpat Bites", "How we try to make this site usable by everyone."],
  allergens: [Allergens, "Allergen guide | Jhatpat Bites", "Allergens in each dish's usual recipe."],
  "group-dining": [Groups, "Group dining | Jhatpat Bites, Jodhpur", "Tables for families, birthdays and office lunches."],
  faq: [Faq, "Questions and answers | Jhatpat Bites, Jodhpur", "Bookings, vegetarian food, spice levels, hours and payment."],
  cuisine: [Cuisine, "Cuisine | Jhatpat Bites, Jodhpur", "Every dish from one part of our menu."],
  "how-to-order": [HowToOrder, "Order with a QR code | Jhatpat Bites", "Scan, order from your table and pay at the counter."],
  refunds: [Refunds, "Payments and refunds | Jhatpat Bites", "How you pay and what happens if something is wrong."],
  "food-safety": [FoodSafety, "Food and allergies | Jhatpat Bites", "Allergens, vegetarian marks and heat levels."],
  disclaimer: [Disclaimer, "Disclaimer | Jhatpat Bites", "Photographs, prices and outside services."],
  complaints: [Complaints, "Complaints and your data | Jhatpat Bites", "How to raise a problem or have your details removed."],
  "site-map": [SiteMap, "All pages | Jhatpat Bites", "Every page on this website."],
  privacy: [Privacy, "Privacy | Jhatpat Bites", "What happens to the details you send us."],
  terms: [Terms, "Terms of use | Jhatpat Bites", "Terms for using this website and requesting a table."],
  credits: [Credits, "Photo credits | Jhatpat Bites", "Who took the photographs on this site and their licences."],
};

export default function App() {
  const path = usePath();
  const [, page = "", param = ""] = path.split("/");
  const admin = page === "admin";
  const route = PAGES[page];
  useReveal(path);
  const lang = useLang(); // the public pages are redrawn when the language changes
  const { name, address } = useApp().settings;

  // Old links looked like /#menu and /#dish/x; send them to the new addresses
  useEffect(() => {
    if (window.location.hash.length > 1 && window.location.pathname === "/") {
      const target = "/" + window.location.hash.slice(1);
      window.history.replaceState({}, "", target);
      navigate(target);
    }
  }, []);

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, [path]);

  useEffect(() => {
    const [, title, description] = route || [null, admin ? "Dashboard | Jhatpat Bites" : "Page not found | Jhatpat Bites", ""];
    document.title = localize(title, { name, address });
    const meta = (sel, value) => document.querySelector(sel)?.setAttribute("content", value);
    meta('meta[name="description"]', localize(description, { name, address }));
    meta('meta[property="og:title"]', localize(title, { name, address }));
    meta('meta[property="og:description"]', localize(description, { name, address }));
    meta('meta[name="robots"]', route && page !== "order" ? "index,follow" : "noindex");
    // one address per page for search engines, without ?t= and the like
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) document.head.append(canonical = Object.assign(document.createElement("link"), { rel: "canonical" }));
    canonical.href = window.location.origin + window.location.pathname;
  }, [route, admin, path, page, name, address]);

  if (page === "print-menu") return <Suspense fallback={null}><PrintMenu /></Suspense>;

  if (admin) {
    return (
      <RouteErrorBoundary resetKey={path}>
        <Suspense fallback={<p className="wrap pad">Loading dashboard…</p>}>
          <AdminPage />
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  const Page = route?.[0];
  return (
    <Fragment key={lang}>
      <a className="skip-link" href="#main">{t("Skip to content")}</a>
      <div className={page === "order" ? "ordering" : undefined}><Navbar page={page} /></div>
      <main id="main" tabIndex={-1}>
        <RouteErrorBoundary resetKey={path}>
          {Page ? <Suspense fallback={<div className="page-wait wrap" aria-busy="true"><div className="skeleton" /><div className="skeleton skeleton-row" /><div className="skeleton skeleton-row" /></div>}><Page key={path + window.location.search} id={decodeURIComponent(param)} /></Suspense> : <NotFound />}
        </RouteErrorBoundary>
      </main>
      <Footer />
      <CartBar page={page} />
      <ToTop />
      <CommandPalette />
    </Fragment>
  );
}
