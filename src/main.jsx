import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AppProvider } from "./store/AppStore.jsx";
import { ErrorBoundary, watchErrors } from "./components/ErrorBoundary.jsx";
import { watchInstall } from "./lib/install.js";
import "./styles.css";

watchErrors();
watchInstall();

// Offline support and "add to home screen": production builds only, so development is never served from cache
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

// the saved theme applies from the first paint; the printable menu is paper, so it stays light
try { if (window.location.pathname !== "/print-menu" && localStorage.getItem("theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch { /* storage blocked */ }

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AppProvider>
        <App />
      </AppProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
