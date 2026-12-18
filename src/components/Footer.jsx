export function Footer({ setView }) {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <span className="footer-brand">FOOD MENU</span>
        <div className="footer-links">
          <button onClick={() => setView("home")}>Home</button>
          <button onClick={() => setView("menu")}>Menu</button>
          <button onClick={() => setView("about")}>About</button>
          <button onClick={() => setView("contact")}>Contact</button>
          <button onClick={() => setView("privacy")}>Privacy</button>
        </div>
        <p className="copy">© {new Date().getFullYear()} Food Menu. All rights reserved.</p>
        <button className="admin-link" onClick={() => setView("admin")}>Owner login</button>
      </div>
    </footer>
  );
}
