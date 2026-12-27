/** Ready-made picks from the live menu, and a page for planning a visit. */
import { PiBookOpenText, PiCalendarCheck, PiQrCode, PiClock, PiMapPin, PiUsersThree, PiWallet, PiForkKnife } from "react-icons/pi";
import { PageHead } from "../components/PageHead.jsx";
import { MenuCard } from "../components/MenuCard.jsx";
import { FindUs } from "../components/FindUs.jsx";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";

function Collection({ image, title, intro, pick }) {
  const { menu, loading, error, retry } = useApp();
  const list = menu.filter(pick);
  return (
    <>
      <PageHead image={image} title={title}><p>{intro}</p></PageHead>
      <div className="wrap pad">
        {error && <div className="notice bad" role="alert">{error} <button className="btn small" onClick={retry}>Try again</button></div>}
        {!loading && !error && <p className="count">{list.length ? `${list.length} ${list.length === 1 ? "dish" : "dishes"}` : "Nothing to show here today. The full menu has everything we cook."}</p>}
        <div className="dish-grid">{list.map(d => <MenuCard key={d.id} item={d} />)}</div>
        <div className="actions cuisine-actions">
          <Link to="/menu" className="btn"><PiBookOpenText aria-hidden="true" /> Full menu</Link>
          <Link to="/how-to-order" className="btn ghost"><PiQrCode aria-hidden="true" /> Order by QR</Link>
          <Link to="/contact" className="btn ghost"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>
        </div>
      </div>
    </>
  );
}

export const Popular = () => <Collection image="/photos/dum-biryani.jpg" title="Popular dishes" intro="The plates guests ask for most." pick={d => d.popular} />;
export const Budget = () => <Collection image="/photos/butter-dosa.jpg" title="Under ₹200" intro="Good food that goes easy on the wallet." pick={d => d.price <= 200} />;
export const Sweets = () => <Collection image="/photos/kesar-rasmalai.jpg" title="Sweets and drinks" intro="Something cold to sip, something sweet to finish." pick={d => d.category === "desserts" || d.category === "drinks"} />;

export function Visit() {
  const { settings } = useApp();
  const FACTS = [
    [PiClock, "When we are open", settings.hours],
    [PiMapPin, "Where we are", settings.address],
    [PiUsersThree, "Coming as a group", "Request a table for up to 50 guests."],
    [PiWallet, "Paying", "Cash, UPI or card at the counter."],
    [PiForkKnife, "Vegetarian food", "Vegetarian dishes carry a green mark."],
  ];
  return (
    <>
      <PageHead image="/photos/gallery/arch.jpg" title="Visit us"><p>What to know before you set out.</p></PageHead>
      <section className="pad wrap">
        <ul className="visit-facts">
          {FACTS.map(([Icon, title, text]) => <li key={title} className="reveal"><Icon aria-hidden="true" /><h2>{title}</h2><p>{text}</p></li>)}
        </ul>
      </section>
      <FindUs title="Find the door" />
    </>
  );
}
