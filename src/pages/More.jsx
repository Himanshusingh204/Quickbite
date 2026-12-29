/** QR ordering guide, further policy pages and the site map. Each states only what this site really does. */
import { useEffect, useState } from "react";
import { PiQrCode, PiForkKnife, PiReceipt, PiStar, PiBookOpenText, PiMapPin, PiShieldCheck, PiCheckCircle, PiPhoneCall } from "react-icons/pi";
import { Page } from "./Policies.jsx";
import { PageHead } from "../components/PageHead.jsx";
import { Link } from "../lib/router.jsx";
import { categories, labelFor } from "../constants.js";
import { api } from "../lib/api.js";

const g = n => `/photos/gallery/${n}.jpg`;
const STEPS = [
  [PiQrCode, "Scan the card on your table", "Point your phone camera at it. There is no app to install and no account to make."],
  [PiForkKnife, "Choose and send", "Add dishes, write a note such as less spicy, and send the order to the kitchen."],
  [PiReceipt, "Follow it, then pay", "Your phone shows when the food is being cooked and when it is ready. Pay at the counter in cash, UPI or card, or online where offered."],
  [PiStar, "Rate your meal", "After you have paid you can leave a star rating and a few words."],
];

function MenuQr() {
  const [src, setSrc] = useState("");
  useEffect(() => {
    // the server knows the address a phone can open; without a server, use this page's own address
    api("/qr?v=2&path=/menu").then(c => setSrc(c.qr)).catch(() => import("qrcode").then(q => q.toDataURL(`${window.location.origin}/menu`, { width: 480, margin: 1 })).then(setSrc).catch(() => {}));
  }, []);
  return (
    <figure className="menu-qr">
      {src && <img src={src} alt="QR code that opens the menu" width="240" height="240" />}
      <figcaption>Scan to open the menu on your phone. To order, scan the card on your table.</figcaption>
    </figure>
  );
}

const PATHS = [
  { title: "At the restaurant", note: "You are sitting at one of our tables.", image: g("thali"), steps: STEPS },
  { title: "From home", note: "You want to book a table, or order before you come.", image: g("courtyard"), to: "/order", action: "Start now", steps: [
    [PiForkKnife, "Pick Order food or Book a table", "Open the Order page and choose one."],
    [PiCheckCircle, "Add your details", "Your name, phone number, and when you are coming."],
    [PiPhoneCall, "Wait for our call", "Your table is booked once we phone you."],
  ] },
];

export const HowToOrder = () => (
  <>
    <PageHead image={g("thali")} title="Order with a QR code"><p>Two ways to order. Pick the one that fits you.</p></PageHead>
    <div className="wrap pad how">
      {PATHS.map(path => (
        <section key={path.title} className="how-path" aria-label={path.title}>
          <figure><img src={path.image} alt="" loading="lazy" width="640" height="420" /></figure>
          <div>
            <h2>{path.title}</h2>
            <p>{path.note}</p>
            <ol>
              {path.steps.map(([Icon, title, text]) => <li key={title}><Icon aria-hidden="true" /><div><h3>{title}</h3><p>{text}</p></div></li>)}
            </ol>
            {path.to ? <Link to={path.to} className="btn marigold">{path.action}</Link> : <MenuQr />}
          </div>
        </section>
      ))}
    </div>
  </>
);

export const Refunds = () => (
  <Page title="Payments and refunds" image={g("cup")} intro="We take no money through this website.">
    <h2>Paying</h2><p>You pay at the counter after your meal, in cash, UPI or card. If a “Pay now” button appears under your order, you can instead pay online through Razorpay. Card and bank details are entered in Razorpay’s window, not stored by us.</p>
    <h2>A wrong or missing dish</h2><p>Tell the staff at your table before you pay, so the bill can be put right.</p>
    <h2>After you have paid</h2><p>Speak to us at the counter, or <Link to="/contact">send a message</Link> with the date and your table number.</p>
  </Page>
);

export const FoodSafety = () => (
  <Page title="Food and allergies" image={g("spices")} intro="What to tell us, and where to look before you order.">
    <h2>Allergies</h2><p>Each dish lists the allergens of its usual recipe, and the <Link to="/allergens">allergen guide</Link> shows them together. One kitchen handles dairy, nuts, wheat and soy, so nothing can be promised free of them.</p>
    <h2>Vegetarian marks</h2><p>A green square marks vegetarian dishes on the menu.</p>
    <h2>Heat</h2><p>Chilli marks show how hot a dish usually is. Ask for less spice in the note on your order.</p>
  </Page>
);

export const Disclaimer = () => (
  <Page title="Disclaimer" image={g("arch")} intro="How far to rely on what you read here.">
    <h2>Photographs</h2><p>Some photographs are illustrative and your plate may look different. Credits are on the <Link to="/credits">photo credits</Link> page.</p>
    <h2>Prices and availability</h2><p>Prices can change, and a dish can sell out during the day. The bill at the counter is final.</p>
    <h2>Outside services</h2><p>The map and review links open Google, which has its own terms.</p>
  </Page>
);

export const Complaints = () => (
  <Page title="Complaints and your data" image={g("jharokha")} intro="How to raise a problem, or ask us to delete your details.">
    <h2>While you are here</h2><p>Ask for the manager. It is the quickest way to put something right.</p>
    <h2>Later</h2><p><Link to="/contact">Send a message</Link> with your name, phone number and what happened.</p>
    <h2>Your details</h2><p>To have a request or message you sent removed, ask the same way. The <Link to="/privacy">privacy page</Link> says what is kept.</p>
  </Page>
);

const MAP = [
  ["Eat", [["menu", "Menu"], ["popular", "Popular dishes"], ["under-200", "Under ₹200"], ["sweets-and-drinks", "Sweets and drinks"], ["print-menu", "Printable menu"], ["how-to-order", "Order by QR"], ["allergens", "Allergen guide"], ["group-dining", "Group dining"]]],
  ["Cuisines", categories.slice(1).map(c => [`cuisine/${c}`, labelFor(c)])],
  ["Visit", [["visit", "Visit us"], ["contact", "Book and contact"], ["about", "About"], ["gallery", "Gallery"], ["faq", "Questions"]]],
  ["Policies", [["privacy", "Privacy"], ["cookies", "Cookies"], ["terms", "Terms of use"], ["refunds", "Payments and refunds"], ["cancellation-policy", "Cancellations"], ["food-safety", "Food and allergies"], ["disclaimer", "Disclaimer"], ["complaints", "Complaints"], ["accessibility", "Accessibility"], ["credits", "Photo credits"]]],
];
export const SiteMap = () => (
  <Page title="All pages" image={g("fort")} intro="Everything on this website in one place.">
    <div className="site-map">
      {MAP.map(([title, links]) => <nav key={title} aria-label={title}><h2>{title === "Visit" ? <PiMapPin aria-hidden="true" /> : title === "Policies" ? <PiShieldCheck aria-hidden="true" /> : title === "Eat" ? <PiForkKnife aria-hidden="true" /> : <PiBookOpenText aria-hidden="true" />} {title}</h2>{links.map(([to, label]) => <Link key={to} to={`/${to}`}>{label}</Link>)}</nav>)}
    </div>
  </Page>
);
