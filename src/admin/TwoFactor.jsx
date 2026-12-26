/** Turn the second sign-in step on or off for your own account. */
import { useState } from "react";
import { api } from "../lib/api.js";

export function TwoFactor({ user }) {
  const [on, setOn] = useState(user.twoFactor);
  const [setup, setSetup] = useState(null);
  const [value, setValue] = useState("");
  const [status, setStatus] = useState({ type: "", text: "" });
  const send = (path, body, then) => api(path, { method: "POST", body }).then(then).catch(e => setStatus({ type: "bad", text: e.message }));
  const submit = e => {
    e.preventDefault();
    if (on) send("/auth/2fa/disable", { password: value }, () => { setOn(false); setValue(""); setStatus({ type: "good", text: "Two-factor sign-in is off." }); });
    else send("/auth/2fa/enable", { code: value }, () => { setOn(true); setSetup(null); setValue(""); setStatus({ type: "good", text: "Two-factor sign-in is on." }); });
  };
  return (
    <form className="card" onSubmit={submit}>
      <h3 className="form-title">Two-factor sign-in</h3>
      {status.text && <p className={`notice ${status.type}`} role="status">{status.text}</p>}
      <p>{on ? "On. Signing in needs your password and a code from your phone." : "Adds a 6-digit code from an authenticator app to your sign-in."}</p>
      {!on && !setup && <button type="button" className="btn ghost" onClick={() => send("/auth/2fa/setup", {}, s => { setSetup(s); setStatus({ type: "", text: "" }); })}>Set it up</button>}
      {setup && <>
        <p>Scan this with Google Authenticator or a similar app, or type the key <code>{setup.secret}</code>. Then enter the code it shows.</p>
        <img src={setup.qr} alt="QR code for your authenticator app" width="200" height="200" />
      </>}
      {(on || setup) && <>
        <label className="field"><span>{on ? "Your password, to turn it off" : "6-digit code"}</span>
          <input className="input" type={on ? "password" : "text"} inputMode={on ? undefined : "numeric"} autoComplete={on ? "current-password" : "one-time-code"} value={value} onChange={e => setValue(e.target.value)} required /></label>
        <button className="btn">{on ? "Turn off" : "Turn on"}</button>
      </>}
      {!on && <p><small>If the phone is lost, the owner resets your password under Team, which turns this off.</small></p>}
    </form>
  );
}
