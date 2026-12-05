import React, { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, reload, signOut } from "firebase/auth";
import { auth } from "./lib/firebase.js";
import "./admin.css";

async function adminRequest(token, payload) {
  const response = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.message || "The request could not be completed.");
  return result;
}

const money = value => "TSh " + Math.round(Number(value) || 0).toLocaleString("en-US");
const date = value => value ? new Date(value).toLocaleDateString("en-TZ", { day: "numeric", month: "short", year: "numeric" }) : "—";

export default function AdminApp() {
  const [user, setUser] = useState(null);
  const [configured, setConfigured] = useState(false);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState("login");
  const [setupStep, setSetupStep] = useState("create");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("admin@mauzobora.co.tz");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState({ total: 0, paid: 0, expired: 0, free: 0 });
  const [search, setSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "setup-status" })
    }).then(response => response.json()).then(result => {
      if (active) {
        setConfigured(!!result.configured);
        setMode(result.configured ? "login" : "setup");
      }
    }).catch(() => { if (active) setError("Could not check administrator setup. Please refresh the page."); })
      .finally(() => { if (active) setChecking(false); });
    const unsubscribe = onAuthStateChanged(auth, current => {
      if (active) setUser(current);
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  async function loadUsers(current = auth.currentUser) {
    if (!current) return;
    setLoadingUsers(true);
    setError("");
    try {
      const token = await current.getIdToken(true);
      const result = await adminRequest(token, { action: "users" });
      setUsers(result.users || []);
      setSummary(result.summary || { total: 0, paid: 0, expired: 0, free: 0 });
    } catch (e) {
      setError(e.message || "Could not load customer accounts.");
    } finally {
      setLoadingUsers(false);
    }
  }

  useEffect(() => {
    if (user && configured) loadUsers(user);
  }, [user, configured]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!configured && setupStep === "create") {
        if (auth.currentUser) await signOut(auth);
        const credential = await createUserWithEmailAndPassword(auth, "admin@mauzobora.co.tz", password);
        await sendEmailVerification(credential.user);
        await signOut(auth);
        setSetupStep("signin");
        setPassword("");
        setNotice("A verification link has been sent to admin@mauzobora.co.tz. Verify the email, then sign in here to finish setting up the administrator.");
        return;
      }

      const credential = await signInWithEmailAndPassword(auth, email.trim() || "admin@mauzobora.co.tz", password);
      if (!configured) {
        await reload(credential.user);
        if (!credential.user.emailVerified) {
          await signOut(auth);
          throw new Error("Please open the verification link sent to admin@mauzobora.co.tz, then return here.");
        }
        const token = await credential.user.getIdToken(true);
        await adminRequest(token, { action: "bootstrap" });
        await credential.user.getIdToken(true);
        setConfigured(true);
        setMode("login");
        setPassword("");
        setNotice("");
        await loadUsers(credential.user);
      } else {
        await credential.user.getIdToken(true);
        setPassword("");
        await loadUsers(credential.user);
      }
    } catch (e) {
      setError(e.code === "auth/email-already-in-use"
        ? "An account already exists for this email. Use the administrator sign-in step."
        : e.code === "auth/weak-password"
          ? "Use a password with at least 6 characters."
          : e.code === "auth/invalid-credential"
            ? "Email or password is incorrect."
            : e.message || "Could not complete the request.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await signOut(auth);
    setUsers([]);
    setSummary({ total: 0, paid: 0, expired: 0, free: 0 });
    setPassword("");
    setError("");
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter(item => [item.email, item.name, item.businessName, item.plan, item.uid]
      .some(value => String(value || "").toLowerCase().includes(term)));
  }, [users, search]);

  if (checking) return <main className="mz-admin-loading"><span className="mz-admin-spinner"/>Checking secure administrator setup…</main>;

  if (!configured || !user) {
    const setup = !configured;
    return <main className="mz-admin-auth">
      <section className="mz-admin-auth-card">
        <a className="mz-admin-brand" href="/"><img src="/mauzobora-logo.svg" alt=""/> <span>Mauzobora<small>Administration</small></span></a>
        <div className="mz-admin-eyebrow">SECURE ADMINISTRATION</div>
        <h1>{setup ? (setupStep === "create" ? "Create the first admin account" : "Verify your administrator email") : "Administrator sign in"}</h1>
        <p>{setup
          ? (setupStep === "create" ? "Create the one administrator account using the approved email address. Email verification is required before access is granted." : "Verify the email address, then sign in with the password you just created to complete the one-time setup.")
          : "Sign in with the administrator account created during the initial setup."}</p>
        {setup && user && <div className="mz-admin-notice">A different Mauzobora account is currently signed in ({user.email}). Sign out before creating the dedicated administrator account.</div>}
        {(!setup || !user) && <form onSubmit={submit}>
          <label>Email address<input type="email" autoComplete="username" required value={setup ? "admin@mauzobora.co.tz" : email} onChange={e=>setEmail(e.target.value)} readOnly={setup} placeholder="admin@mauzobora.co.tz"/></label>
          <label>Password<input type="password" autoComplete={setup && setupStep === "create" ? "new-password" : "current-password"} minLength="6" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label>
          {error && <div className="mz-admin-error" role="alert">{error}</div>}
          {notice && <div className="mz-admin-notice" role="status">{notice}</div>}
          <button className="mz-admin-primary" disabled={busy}>{busy ? "Please wait…" : setup ? (setupStep === "create" ? "Create administrator account" : "Verify email & finish setup") : "Sign in"}</button>
          {setup && setupStep === "create" && <button type="button" className="mz-admin-secondary" onClick={()=>{setSetupStep("signin");setError("");setNotice("Sign in after verifying admin@mauzobora.co.tz to complete administrator setup.");}}>Already created the account? Continue</button>}
        </form>}
        {setup && user && <button className="mz-admin-primary" onClick={logout}>Sign out current account</button>}
        {!setup && user && <button className="mz-admin-secondary" onClick={logout}>Sign out</button>}
        {!setup && !user && error && <div className="mz-admin-error" role="alert">{error}</div>}
        <a className="mz-admin-back" href="/">← Back to Mauzobora</a>
      </section>
    </main>;
  }

  return <main className="mz-admin-shell">
    <header className="mz-admin-topbar">
      <a className="mz-admin-brand" href="/"><img src="/mauzobora-logo.svg" alt=""/> <span>Mauzobora<small>Admin portal</small></span></a>
      <div className="mz-admin-account"><span>{user.email}</span><button onClick={logout}>Sign out</button></div>
    </header>
    <section className="mz-admin-content">
      <div className="mz-admin-heading">
        <div><div className="mz-admin-eyebrow">ADMINISTRATION</div><h1>Customer accounts</h1><p>Review registered shops and their subscription status.</p></div>
        <button className="mz-admin-secondary" onClick={()=>loadUsers()} disabled={loadingUsers}>{loadingUsers ? "Refreshing…" : "Refresh data"}</button>
      </div>
      {error && <div className="mz-admin-error mz-admin-wide-error" role="alert">{error}</div>}
      <div className="mz-admin-stats">
        <article><span>Total accounts</span><strong>{summary.total.toLocaleString("en-US")}</strong><small>All registered accounts</small></article>
        <article><span>Paid subscriptions</span><strong>{summary.paid.toLocaleString("en-US")}</strong><small>Currently active</small></article>
        <article><span>Expired subscriptions</span><strong>{summary.expired.toLocaleString("en-US")}</strong><small>Previously active</small></article>
        <article><span>Free accounts</span><strong>{summary.free.toLocaleString("en-US")}</strong><small>Not currently subscribed</small></article>
      </div>
      <section className="mz-admin-table-card">
        <div className="mz-admin-table-heading"><div><h2>All users</h2><p>{filtered.length} account{filtered.length===1?"":"s"} shown</p></div><input aria-label="Search users" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search business, email or plan…"/></div>
        <div className="mz-admin-table-wrap">
          <table>
            <thead><tr><th>Business / owner</th><th>Email</th><th>Plan</th><th>Payment status</th><th>Last payment</th><th>Expires</th><th>Registered</th></tr></thead>
            <tbody>
              {filtered.map(item=><tr key={item.uid}>
                <td><strong>{item.businessName}</strong>{item.name && item.name!==item.businessName && <small>{item.name}</small>}</td>
                <td>{item.email || "—"}</td>
                <td className="mz-admin-plan">{item.plan === "bure" ? "No plan" : item.plan.charAt(0).toUpperCase()+item.plan.slice(1)}</td>
                <td><span className={"mz-admin-status "+item.subscriptionStatus}>{item.subscriptionStatus==="paid"?"Paid":item.subscriptionStatus==="expired"?"Expired":"Free"}</span></td>
                <td>{item.lastPaymentAmount ? money(item.lastPaymentAmount) : "—"}</td>
                <td>{item.expiresAtMs ? date(item.expiresAtMs) : "—"}</td>
                <td>{date(item.createdAt)}</td>
              </tr>)}
              {!filtered.length && <tr><td colSpan="7" className="mz-admin-empty">{loadingUsers ? "Loading accounts…" : "No accounts match your search."}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mz-admin-table-foot">Subscription status is based on the verified subscription records stored by Mauzobora.</div>
      </section>
    </section>
  </main>;
}
