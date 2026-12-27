/** Text pages: questions, privacy, terms and photo credits. Keep Privacy in step with server.js. */
import { PiEnvelope, PiQrCode } from "react-icons/pi";
import { PageHead } from "../components/PageHead.jsx";
import { Page } from "./Policies.jsx";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import credits from "../data/credits.json";

export function Faq() {
  const { settings } = useApp();
  const QA = [
    ["Is a table request a confirmed booking?", "No. We phone you to confirm. Please wait for that call before you set out with a large group."],
    ["How large a group can you seat?", "You can request a table for 1 to 50 guests. For more than 50, send us a message."],
    ["Do you serve vegetarian food?", "Yes. Each dish carries a mark, and the menu has a vegetarian-only filter."],
    ["Can you make a dish less spicy?", "Tell us when you order. The menu shows the usual spice level of each dish."],
    ["I have an allergy. What should I do?", "Tell the staff before you order. Our kitchen uses dairy, nuts and wheat, so we cannot promise any dish is free of them."],
    ["When are you open?", `${settings.hours}.`],
    ["Can I order on the website?", "At our tables, yes: scan the QR code on your table and send your order to the kitchen. Pay at the counter, or online if a “Pay now” button appears. We do not deliver."],
  ];
  return (
    <>
    <PageHead image="/photos/gallery/gulab.jpg" title="Questions and answers" />
    <div className="wrap pad faq">
      {QA.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      <div className="info-next">
        <Link className="btn" to="/contact"><PiEnvelope aria-hidden="true" /> Ask us something else</Link>
        <Link className="btn ghost" to="/how-to-order"><PiQrCode aria-hidden="true" /> How QR ordering works</Link>
      </div>
    </div>
    </>
  );
}

export function Privacy() {
  return (
    <Page title="Privacy" image="/photos/gallery/jharokha.jpg" intro="We run no ads or analytics and take no payments.">
      <h2>What you send us</h2>
      <p>With a table request or message we receive your name, phone number and what you type. It is saved in our database and a server log, and emailed to the owner, so we can call you back. If you add your email address, we send a confirmation to it. If a page on this site crashes, the error text and page name are recorded so we can fix it. Staff with permission to handle bookings can see it.</p>
      <h2>Table orders and ratings</h2>
      <p>An order saves the table, the dishes, your note and your mobile number. The number lets staff confirm the order and is removed once the order is paid or cancelled. A rating you leave after paying can be shown on the home page, without your name.</p>
      <h2>Cookies</h2>
      <p>One cookie, used only to keep staff signed in to the dashboard. Visitors receive none from us.</p>
      <h2>Third parties</h2>
      <p>Pages with a map load it from Google. Your browser then contacts Google and Google's privacy policy applies.</p>
      <h2>How long we keep it</h2>
      <p>Until the owner deletes it. To have your details removed, phone us or send a message.</p>
    </Page>
  );
}

export function Terms() {
  return (
    <Page title="Terms of use" image="/photos/gallery/fort.jpg" intro="The short rules for using this website.">
      <h2>Menu and prices</h2>
      <p>Dishes, prices and availability can change without notice. The price on the day, at the restaurant, is the one that applies.</p>
      <h2>Table requests</h2>
      <p>A request sent through this site is not a booking until we confirm it by phone. Please tell us if your plans change.</p>
      <h2>Photographs</h2>
      <p>Photos illustrate the kind of food we serve. A dish on your plate may look different. See <Link to="/credits">photo credits</Link>.</p>
      <h2>Fair use</h2>
      <p>Do not send false requests, automated submissions or attempts to break into the site.</p>
    </Page>
  );
}

export function Credits() {
  return (
    <Page title="Photo credits" image="/photos/gallery/chai.jpg" intro="From Wikimedia Commons, cropped, colour adjusted and compressed for this site.">
      <ul className="credit-grid">
        {credits.map(c => (
          <li key={c.file}>
            <a href={c.page} target="_blank" rel="noopener noreferrer">{c.title}</a> by {c.creator},{" "}
            {c.license_url ? <a href={c.license_url} target="_blank" rel="noopener noreferrer">{c.license}</a> : c.license}
          </li>
        ))}
      </ul>
    </Page>
  );
}
