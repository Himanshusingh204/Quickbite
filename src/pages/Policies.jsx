/** Policy and help pages. Each states only what this website and server actually do. */
import { Children, Fragment } from "react";
import { PiCookie, PiHardDrives, PiGlobe, PiCalendarCheck, PiClock, PiForkKnife, PiCheckCircle, PiWarningCircle, PiUsersThree, PiPhone, PiWallet, PiLeaf, PiFire, PiImage, PiTag, PiTrash, PiPaperPlaneTilt, PiInfo, PiBookOpenText, PiEnvelope, PiList } from "react-icons/pi";
import { PageHead } from "../components/PageHead.jsx";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { categories, labelFor } from "../constants.js";

/** An icon for a card, chosen from the words in its heading. */
const ICONS = [
  [/cookie/i, PiCookie], [/browser|how long/i, PiHardDrives], [/other services|third|outside/i, PiGlobe],
  [/booking|table requests/i, PiCalendarCheck], [/cancel/i, PiClock], [/order|menu and prices/i, PiForkKnife],
  [/done|fair use/i, PiCheckCircle], [/wrong|limits|allerg/i, PiWarningCircle], [/guests|more than/i, PiUsersThree],
  [/here|later/i, PiPhone], [/paying|paid/i, PiWallet], [/vegetarian/i, PiLeaf], [/heat/i, PiFire],
  [/photo/i, PiImage], [/price/i, PiTag], [/details/i, PiTrash], [/send/i, PiPaperPlaneTilt],
];
function withIcon(h2) {
  const Icon = ICONS.find(([re]) => re.test(String(h2.props.children)))?.[1] || PiInfo;
  return <h2 key={h2.key}><Icon className="card-icon" aria-hidden="true" />{h2.props.children}</h2>;
}

/** Turns "heading, text, heading, text" into one card per heading; anything before or without a heading spans the row. */
function cards(children) {
  const nodes = Children.toArray(children?.type === Fragment ? children.props.children : children);
  const groups = [];
  for (const node of nodes) {
    if (node.type === "h2" || !groups.length || node.props?.className) groups.push([node]);
    else groups[groups.length - 1].push(node);
  }
  return groups.map(g => (g[0].type === "h2" ? <section key={g[0].key} className="info-card">{[withIcon(g[0]), ...g.slice(1)]}</section> : <div key={g[0].key} className="info-wide">{g}</div>));
}

export function Page({ title, image, intro, children }) {
  return (
    <>
      <PageHead image={image} title={title}><p>{intro}</p></PageHead>
      <div className="wrap pad prose">
        <div className="info-grid">{cards(children)}</div>
        <nav className="info-next" aria-label="Where next">
          <Link to="/menu" className="btn"><PiBookOpenText aria-hidden="true" /> See the menu</Link>
          <Link to="/contact" className="btn ghost"><PiEnvelope aria-hidden="true" /> Contact us</Link>
          <Link to="/site-map" className="btn ghost"><PiList aria-hidden="true" /> All pages</Link>
        </nav>
      </div>
    </>
  );
}
const g = n => `/photos/gallery/${n}.jpg`;

export const Cookies = () => (
  <Page title="Cookies and storage" image={g("cup")} intro="Short, because we use very little.">
    <h2>Cookies</h2>
    <p>One cookie, <code>fm_session</code>, is set only when a member of staff signs in to the dashboard. It keeps them signed in and expires within hours. Visitors get no cookie from us.</p>
    <h2>Saved in your browser</h2>
    <ul>
      <li>Dishes you marked with a heart, until you remove them.</li>
      <li>Your table order and table code, until you close the tab.</li>
      <li>A copy of pages and photos, so the menu opens without a connection.</li>
    </ul>
    <p>This stays on your device. Clearing your browser data removes it.</p>
    <h2>Other services</h2>
    <p>The map on the <Link to="/contact">contact page</Link> is provided by Google, which may set its own cookies when it loads. We run no advertising or analytics, so there is nothing to accept or refuse.</p>
  </Page>
);

export const Cancellation = () => (
  <Page title="Bookings and cancellations" image={g("thali")} intro="How a table request becomes a booking, and how to change it.">
    <h2>Booking</h2>
    <p>A request sent from this website is not a booking until we phone you to confirm it.</p>
    <h2>Changing or cancelling</h2>
    <p>Phone us, or <Link to="/contact">send a message</Link> with the name, date and time on your request. There is no cancellation charge, because we take no money in advance.</p>
    <h2>Orders from your table</h2>
    <p>Once the kitchen starts cooking, an order may not be cancellable. Ask a member of staff straight away. You pay at the counter.</p>
    <h2>Something not right?</h2>
    <p>Tell us while you are at the table, so we can put it right.</p>
  </Page>
);

export const Accessibility = () => (
  <Page title="Accessibility" image={g("arch")} intro="The site should work for everyone who wants to eat with us.">
    <h2>What we have done</h2>
    <ul>
      <li>Every control can be reached with a keyboard, with a visible outline.</li>
      <li>Vegetarian and heat marks have text for screen readers, not only colour.</li>
      <li>Moving effects stop when your device asks for reduced motion.</li>
      <li>Text and buttons are checked for contrast with automated tools.</li>
      <li>Text resizes with your browser settings.</li>
    </ul>
    <h2>Known limits</h2>
    <p>The embedded map is outside our control. Automated checks do not replace testing by people who use assistive technology.</p>
    <p>If something does not work for you, <Link to="/contact">tell us</Link> and we will help by phone.</p>
  </Page>
);

export function Allergens() {
  const { menu } = useApp();
  return (
    <>
      <PageHead image={g("chillies")} title="Allergen guide"><p>Usual recipes, listed dish by dish.</p></PageHead>
      <div className="wrap pad">
        <p className="notice bad">Our kitchen handles dairy, nuts, wheat and soy, so no dish can be promised free of them. Tell us about any allergy before you order.</p>
        {categories.slice(1).map(c => {
          const list = menu.filter(d => d.category === c);
          if (!list.length) return null;
          return (
            <section key={c}>
              <h2>{labelFor(c)}</h2>
              <div className="allergen-grid">
                {list.map(d => <Link key={d.id} to={`/dish/${d.id}`}><b>{d.name}</b><span>{d.allergens || "Ask our staff"}</span></Link>)}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

export const Groups = () => (
  <Page title="Group dining" image={g("samosa")} intro="Family dinners, birthdays and office lunches.">
    <h2>Up to 50 guests</h2>
    <p>Send a table request with your date, time and number of guests. Use the note to mention a birthday, children's seating or dishes you want ready.</p>
    <h2>More than 50</h2>
    <p>Send us a message and we will call to talk through what is possible.</p>
    <div className="actions"><Link className="btn" to="/contact"><PiPaperPlaneTilt aria-hidden="true" /> Send your request</Link><Link className="btn ghost" to="/menu"><PiBookOpenText aria-hidden="true" /> Choose dishes</Link></div>
  </Page>
);
