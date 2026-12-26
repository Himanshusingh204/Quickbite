/**
 * App.jsx — routes, per-page titles and the shared page frame.
 * The dashboard is loaded on demand, so visitors never download it.
 */
import { t, useLang } from "./lib/i18n.js";
import { Fragment, lazy, Suspense, useEffect } from "react";
import { Navbar } from "./components/Navbar.jsx";
import { Footer } from "./components/Footer.jsx";
import { Link, usePath, navigate } from "./lib/router.jsx";
import { useApp } from "./store/AppStore.jsx";
import { useReveal } from "./lib/reveal.js";
import { ToTop } from "./components/ToTop.jsx";
import Home from "./pages/Home.jsx";
import MenuPage from "./pages/Menu.jsx";
/** A page that is downloaded the first time someone opens it. */
const page_ = (load, name = "default") => lazy(() => load().then(m => ({ default: m[name] })));
const Dish = page_(() => import("./pages/Dish.jsx"));
const Order = page_(() => import("./pages/Order.jsx"));
const Gallery = page_(() => import("./pages/Gallery.jsx"));
const About = page_(() => import("./pages/About.jsx"));
const Contact = page_(() => import("./pages/Contact.jsx"));
const PrintMenu = page_(() => import("./pages/PrintMenu.jsx"));
const Cuisine = page_(() => import("./pages/Cuisine.jsx"));
const policies = () => import("./pages/Policies.jsx"), info = () => import("./pages/Info.jsx"), more = () => import("./pages/More.jsx");
const [Cookies, Cancellation, Accessibility, Allergens, Groups] = ["Cookies", "Cancellation", "Accessibility", "Allergens", "Groups"].map(n => page_(policies, n));
const [Faq, Privacy, Terms, Credits] = ["Faq", "Privacy", "Terms", "Credits"].map(n => page_(info, n));
const [HowToOrder, Refunds, FoodSafety, Disclaimer, Complaints, SiteMap] = ["HowToOrder", "Refunds", "FoodSafety", "Disclaimer", "Complaints", "SiteMap"].map(n => page_(more, n));
const AdminPage = lazy(() => import("./admin/AdminPage.jsx"));

const PAGES = {
  "": [Home, "Neel Chulha | Vegetarian-friendly restaurant in Sardarpura, Jodhpur", "Curries, tandoor, dosas, Indo-Chinese and sweets in Sardarpura, Jodhpur. See the menu and request a table."],
  order: [Order, "Order from your table | Neel Chulha", "Scan the QR code on your table to order."],
  menu: [MenuPage, "Menu and prices | Neel Chulha, Jodhpur", "The full menu with prices in rupees. Search, filter by cuisine, or show vegetarian dishes only."],
  dish: [Dish, "Dish | Neel Chulha, Jodhpur", "A dish from our menu, with its price and description."],
  gallery: [Gallery, "Gallery | Neel Chulha, Jodhpur", "Photographs of our food and of the blue city around us."],
  about: [About, "About | Neel Chulha, Jodhpur", "A neighbourhood kitchen in Sardarpura, Jodhpur, cooking to order."],
  contact: [Contact, "Book a table and contact | Neel Chulha, Jodhpur", "Request a table, send a message, and find our address and opening hours."],
  "print-menu": [PrintMenu, "Printable menu | Neel Chulha", "The full menu with photographs, ready to print."],
  cookies: [Cookies, "Cookies and storage | Neel Chulha", "What this site stores on your device."],
  "cancellation-policy": [Cancellation, "Bookings and cancellations | Neel Chulha", "How to change or cancel a table request."],
  accessibility: [Accessibility, "Accessibility | Neel Chulha", "How we try to make this site usable by everyone."],
  allergens: [Allergens, "Allergen guide | Neel Chulha", "Allergens in each dish's usual recipe."],
  "group-dining": [Groups, "Group dining | Neel Chulha, Jodhpur", "Tables for families, birthdays and office lunches."],
  faq: [Faq, "Questions and answers | Neel Chulha, Jodhpur", "Bookings, vegetarian food, spice levels, hours and payment."],
  cuisine: [Cuisine, "Cuisine | Neel Chulha, Jodhpur", "Every dish from one part of our menu."],
  "how-to-order": [HowToOrder, "Order with a QR code | Neel Chulha", "Scan, order from your table and pay at the counter."],
  refunds: [Refunds, "Payments and refunds | Neel Chulha", "How you pay and what happens if something is wrong."],
  "food-safety": [FoodSafety, "Food and allergies | Neel Chulha", "Allergens, vegetarian marks and heat levels."],
  disclaimer: [Disclaimer, "Disclaimer | Neel Chulha", "Photographs, prices and outside services."],
  complaints: [Complaints, "Complaints and your data | Neel Chulha", "How to raise a problem or have your details removed."],
  "site-map": [SiteMap, "All pages | Neel Chulha", "Every page on this website."],
  privacy: [Privacy, "Privacy | Neel Chulha", "What happens to the details you send us."],
  terms: [Terms, "Terms of use | Neel Chulha", "Terms for using this website and requesting a table."],
  credits: [Credits, "Photo credits | Neel Chulha", "Who took the photographs on this site and their licences."],
};

export default function App() {
  const path = usePath();
  const [, page = "", param = ""] = path.split("/");
  const admin = page === "admin";
  const route = PAGES[page];
  useReveal(path);
  const lang = useLang(); // the public pages are redrawn when the language changes
  const { name } = useApp().settings;

  // Old links looked like /#menu and /#dish/x; send them to the new addresses
  useEffect(() => {
    if (window.location.hash.length > 1 && window.location.pathname === "/") {
      const target = "/" + window.location.hash.slice(1);
      window.history.replaceState({}, "", target);
      navigate(target);
    }
  }, []);

  useEffect(() => {
    const [, title, description] = route || [null, admin ? "Dashboard | Neel Chulha" : "Page not found | Neel Chulha", ""];
    document.title = title.replace("Neel Chulha", name);
    const meta = (sel, value) => document.querySelector(sel)?.setAttribute("content", value);
    meta('meta[name="description"]', description);
    meta('meta[property="og:title"]', title);
    meta('meta[property="og:description"]', description);
    meta('meta[name="robots"]', route && page !== "order" ? "index,follow" : "noindex");
  }, [route, admin, path, page, name]);

  if (page === "print-menu") return <Suspense fallback={null}><PrintMenu /></Suspense>;

  if (admin) {
    return (
      <Suspense fallback={<p className="wrap pad">Loading dashboard…</p>}>
        <AdminPage />
      </Suspense>
    );
  }

  const Page = route?.[0];
  return (
    <Fragment key={lang}>
      <a className="skip-link" href="#main">{t("Skip to content")}</a>
      <div className={page === "order" ? "ordering" : undefined}><Navbar page={page} /></div>
      <main id="main" tabIndex={-1}>
        {Page ? <Suspense fallback={<div className="page-wait" />}><Page key={path + window.location.search} id={decodeURIComponent(param)} /></Suspense> : (
          <div className="wrap pad center">
            <h1>Page not found</h1>
            <p>The page you are looking for does not exist.</p>
            <Link className="btn" to="/">Go to the home page</Link>
          </div>
        )}
      </main>
      <Footer />
      <ToTop />
    </Fragment>
  );
}
