/**
 * security.mjs — shared security helpers: log redaction, SSRF protection, and safe URL checks.
 */

const SECRET_PATTERNS = [
  /(password|passwd|pwd|secret|token|authorization|cookie|api[_-]?key|totp)\s*[:=]\s*["']?[^\s"',;}]+/gi,
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /Basic\s+[A-Za-z0-9+/=]+/gi,
  /\bsk_(live|test)_[A-Za-z0-9]+/g,
  /\brzp_(live|test)_[A-Za-z0-9]+/g,
];

/** Scrubs passwords, tokens, cookies, and API keys before writing anything to logs. */
export function redactSensitive(input) {
  let out = String(input ?? '');
  for (const re of SECRET_PATTERNS) {
    out = out.replace(re, match => {
      const idx = match.search(/[:=\s]/);
      return idx > 0 ? `${match.slice(0, idx + 1)}[REDACTED]` : '[REDACTED]';
    });
  }
  return out;
}

/**
 * SSRF guard for outbound links/webhooks.
 * Allows only public HTTPS hosts; blocks localhost, RFC-1918 private networks, and cloud metadata IPs.
 */
export function isSafeExternalUrl(raw) {
  if (typeof raw !== 'string') return false;
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
  if (host === '::1' || host === '0.0.0.0') return false;
  // IPv4 literal check (private, loopback, link-local / AWS+GCP metadata 169.254.169.254)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
  }
  return true;
}

/** Formats currency by country/locale safely across INR, USD, GBP, EUR, AED, JPY, etc. */
export function formatMoney(amount, currency = 'INR', locale = 'en-IN') {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
    }).format(Number(amount) || 0);
  } catch {
    return `${currency} ${Number(amount || 0).toFixed(2)}`;
  }
}
