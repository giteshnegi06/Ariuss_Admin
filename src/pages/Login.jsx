import { useState } from "react";
import { useAuth } from "../auth";
import { Icon } from "../ui";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await login(email, password); }
    catch (x) { setErr(x.status ? x.message : "Can't reach the API. Is the backend running?"); }
    finally { setBusy(false); }
  };

  return (
    <div className="login">
      <div className="login__art">
        <img src="https://images.unsplash.com/photo-1600566752355-35792bedcfea?auto=format&fit=crop&w=1400&q=72" alt="" />
        <div className="login__cap"><span>ARIUSS</span><p>Leads, franchise, catalogue and site content, in one place.</p></div>
      </div>
      <form className="login__f" onSubmit={submit}>
        <div className="brand brand--lg">ARIUSS<small>admin</small></div>
        <h1>Welcome back.</h1>
        <p className="muted">Sign in to manage the website.</p>
        <label className="fld"><span>Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus /></label>
        <label className="fld"><span>Password</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></label>
        {err && <div className="err">{err}</div>}
        <button className="btn btn--lg" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<Icon name="right" size={16} /></button>
      </form>
    </div>
  );
}
