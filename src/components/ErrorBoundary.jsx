/** A crash shows a way back instead of a blank page, and the owner sees it under Data and system. */
import { Component } from "react";
import { api } from "../lib/api.js";

let sent = 0;
function report(message) {
  if (sent++ >= 5) return; // one broken page must not flood the log
  api("/client-errors", { method: "POST", body: { message: String(message).slice(0, 500), path: window.location.pathname } }).catch(() => {});
}

export function watchErrors() {
  window.addEventListener("error", e => e.message && report(e.message));
  window.addEventListener("unhandledrejection", e => {
    // An API error with a status is an answer from the server, not a fault in the page
    if (!e.reason?.status) report(e.reason?.message || e.reason);
  });
}

export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { report(error.message); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="wrap pad center">
        <h1>Something went wrong</h1>
        <p>Please reload the page. If you were ordering, your picks are still there.</p>
        <button className="btn" onClick={() => window.location.reload()}>Reload</button>
      </main>
    );
  }
}
