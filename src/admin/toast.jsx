/**
 * toast.jsx — crisp, accessible toast notifications for the owner dashboard.
 * Wrap the dashboard in <ToastProvider>, then call const toast = useToast().
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { PiCheckCircle, PiWarningCircle, PiWarning, PiInfo, PiX } from "react-icons/pi";

const ToastContext = createContext(null);

const ICONS = {
  success: PiCheckCircle,
  error: PiWarningCircle,
  warning: PiWarning,
  info: PiInfo,
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const seq = useRef(0);

  const dismiss = useCallback(id => {
    setItems(prev => prev.filter(t => t.id !== id));
  }, []);

  const push = useCallback((type, message, title) => {
    if (!message) return;
    const id = ++seq.current;
    const duration = type === "error" ? 6000 : 3800;
    setItems(prev => [...prev.slice(-3), { id, type, title, message, duration }]);
    window.setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (message, title) => push("success", message, title),
    error: (message, title) => push("error", message, title),
    warning: (message, title) => push("warning", message, title),
    info: (message, title) => push("info", message, title),
    dismiss,
  }), [push, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions text">
        {items.map(t => {
          const Icon = ICONS[t.type] || PiInfo;
          return (
            <div
              key={t.id}
              className={`toast toast-${t.type}`}
              role={t.type === "error" ? "alert" : "status"}
              style={{ "--toast-ms": `${t.duration}ms` }}
            >
              <Icon className="toast-icon" aria-hidden="true" />
              <div className="toast-body">
                {t.title && <strong>{t.title}</strong>}
                <span>{t.message}</span>
              </div>
              <button
                type="button"
                className="toast-close"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
              >
                <PiX aria-hidden="true" />
              </button>
              <i className="toast-bar" aria-hidden="true" />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

const NOOP = { success() {}, error() {}, warning() {}, info() {}, dismiss() {} };
export const useToast = () => useContext(ToastContext) || NOOP;
