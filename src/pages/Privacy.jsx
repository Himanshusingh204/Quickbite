/**
 * Privacy.jsx — plain-language privacy notice (route #privacy).
 * Keep it in step with what the server stores: see server.js (enquiries, session cookie) and docs/SECURITY.md.
 */
export default function Privacy({ setView }) {
  return (
    <main className="page section">
      <div className="container prose">
        <span className="eyebrow">Privacy</span>
        <h1>Privacy notice</h1>
        <p className="lead">We keep this short. We do not run ads, analytics or online payments on this site.</p>

        <h2>What you send us</h2>
        <p>
          If you use the reservation or message form, we receive your name, phone number and the details you type
          (date, time, number of guests, or your message). We email these to the restaurant owner so they can call you back.
          A copy is also written to the server log, so the owner can check that a message arrived.
        </p>

        <h2>Cookies</h2>
        <p>
          This site sets one cookie, and only for the owner's dashboard login. It is not used for tracking.
          Visitors who do not log in do not receive any cookie from us.
        </p>

        <h2>Third parties</h2>
        <p>
          The contact page shows a Google Maps map. When it loads, your browser contacts Google, and Google's
          privacy policy applies to that. Dish images are local placeholders, so no other outside service is used.
        </p>

        <h2>How long we keep things</h2>
        <p>
          Enquiries stay in the server log until the owner deletes them. Reservation and message emails stay in the owner's inbox.
          If you ask us to delete your details, tell us through the phone number on the contact page.
        </p>

        <h2>Your choices</h2>
        <p>
          You can use the menu without sending us anything. You can also phone the restaurant instead of using the forms.
        </p>

        <div className="hero-actions" style={{ marginTop: "40px" }}>
          <button className="btn-ghost" onClick={() => setView("contact")}>Contact the restaurant</button>
        </div>
      </div>
    </main>
  );
}
