import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../src/lib/firebase.js';
import './pay.css';

const API = '/api/pay/merchant';
const money = value => new Intl.NumberFormat('en-TZ', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 }).format(value || 0);

async function merchantRequest(user, method = 'GET', body) {
  const token = await user.getIdToken();
  const response = await fetch(API, {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
  return data;
}

function Brand() {
  return <a className="pay-brand" href="/" aria-label="Mauzobora Pay home"><span className="pay-brand-mark"><i className="fa-solid fa-bolt" /></span><span>Mauzobora<span className="pay-brand-light">Pay</span><small>PAYMENTS INFRASTRUCTURE</small></span></a>;
}

function Header({ user, onSignIn }) {
  return <header className="pay-header"><div className="pay-wrap pay-header-inner"><Brand /><nav><a href="#platform">Platform</a><a href="#developers">Developers</a><a href="#security">Security</a></nav><div className="pay-header-actions">{user ? <button className="pay-button pay-button-dark pay-button-small" onClick={() => document.getElementById('portal')?.scrollIntoView({ behavior: 'smooth' })}>Open dashboard <i className="fa-solid fa-arrow-right" /></button> : <button className="pay-button pay-button-dark pay-button-small" onClick={onSignIn}>Sign in <i className="fa-solid fa-arrow-right" /></button>}</div></div></header>;
}

function AuthPanel({ onClose, onSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const credential = mode === 'signup'
        ? await createUserWithEmailAndPassword(auth, email.trim(), password)
        : await signInWithEmailAndPassword(auth, email.trim(), password);
      let createdKey = '';
      if (mode === 'signup') {
        const setup = await merchantRequest(credential.user, 'POST', { action: 'create', businessName: name });
        createdKey = setup.apiKey || '';
      }
      onSuccess(credential.user, createdKey);
    } catch (err) {
      setError(err.code === 'auth/email-already-in-use' ? 'An account already exists with this email. Sign in instead.' : err.code === 'auth/weak-password' ? 'Use a password with at least 6 characters.' : err.message || 'Unable to continue.');
    } finally { setBusy(false); }
  }
  return <div className="pay-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><section className="pay-auth-card"><button className="pay-modal-close" onClick={onClose} aria-label="Close"><i className="fa-solid fa-xmark" /></button><Brand /><span className="pay-eyebrow">MERCHANT ACCESS</span><h2>{mode === 'login' ? 'Welcome back' : 'Create your merchant account'}</h2><p>{mode === 'login' ? 'Sign in to manage your payment integration.' : 'Start with a Mauzobora Pay sandbox account.'}</p><form onSubmit={submit}>{mode === 'signup' && <label>Business or project name<input required value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Kibo Online Store" /></label>}<label>Email address<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" /></label><label>Password<input required type="password" minLength="6" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>{error && <div className="pay-error">{error}</div>}<button className="pay-button pay-button-primary pay-button-full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <i className="fa-solid fa-arrow-right" /></button></form><div className="pay-auth-switch">{mode === 'login' ? 'New to Mauzobora Pay?' : 'Already registered?'} <button onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></div><small className="pay-auth-note">Sandbox access is for integration and testing. Live processing is enabled separately.</small></section></div>;
}

function CodeBlock({ children }) {
  return <pre className="pay-code"><code>{children}</code><button onClick={() => navigator.clipboard?.writeText(children)} title="Copy code"><i className="fa-regular fa-copy" /></button></pre>;
}

function Dashboard({ user, onClose, initialKey }) {
  const [merchant, setMerchant] = useState(null);
  const [key, setKey] = useState(initialKey || '');
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [businessName, setBusinessName] = useState('');
  useEffect(() => {
    merchantRequest(user).then(data => { setMerchant(data.merchant || null); setBusinessName(data.merchant?.businessName || ''); }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, [user]);
  async function createMerchant(e) {
    e.preventDefault(); setWorking(true); setError('');
    try { const data = await merchantRequest(user, 'POST', { action: 'create', businessName }); setMerchant(data.merchant); if (data.apiKey) setKey(data.apiKey); setNotice('Your sandbox merchant account is ready.'); }
    catch (e) { setError(e.message); } finally { setWorking(false); }
  }
  async function rotateKey() {
    if (!window.confirm('Rotate your sandbox API key? Your current key will stop working immediately.')) return;
    setWorking(true); setError('');
    try { const data = await merchantRequest(user, 'POST', { action: 'rotate' }); setKey(data.apiKey); setNotice('A new sandbox API key has been created.'); }
    catch (e) { setError(e.message); } finally { setWorking(false); }
  }
  if (loading) return <section className="pay-portal" id="portal"><div className="pay-wrap"><div className="pay-loading"><i className="fa-solid fa-circle-notch fa-spin" /> Loading merchant workspace…</div></div></section>;
  return <section className="pay-portal" id="portal"><div className="pay-wrap">
    <div className="pay-portal-top"><div><span className="pay-eyebrow">MERCHANT WORKSPACE</span><h2>Your developer dashboard</h2><p>Signed in as {user.email}</p></div><button className="pay-button pay-button-outline pay-button-small" onClick={onClose}>Sign out</button></div>
    {error && <div className="pay-error pay-message">{error}</div>}{notice && <div className="pay-success pay-message">{notice}</div>}
    {!merchant ? <div className="pay-create-card"><span className="pay-icon-tile"><i className="fa-solid fa-store" /></span><h3>Set up your merchant profile</h3><p>Tell us what you're building. We'll create a sandbox workspace and issue your first API key.</p><form onSubmit={createMerchant} className="pay-create-form"><label>Business or project name<input required maxLength="100" value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="Your business name" /></label><button className="pay-button pay-button-primary" disabled={working}>{working ? 'Creating…' : 'Create merchant workspace'} <i className="fa-solid fa-arrow-right" /></button></form></div> :
    <div className="pay-dashboard-grid">
      <div className="pay-dashboard-main">
        <div className="pay-card pay-account-card"><div className="pay-card-heading"><div><span className="pay-eyebrow">MERCHANT ACCOUNT</span><h3>{merchant.businessName}</h3></div><span className="pay-status"><i /> Sandbox active</span></div><p>Your merchant workspace is ready for API integration and test payments.</p><div className="pay-account-meta"><span>Merchant ID</span><code>{merchant.merchantId}</code></div></div>
        <div className="pay-card"><div className="pay-card-heading"><div><span className="pay-eyebrow">API CREDENTIALS</span><h3>Sandbox API key</h3></div><span className="pay-mode-label">TEST MODE</span></div><p>Use this key from your server when calling the Mauzobora Pay API. Never expose it in browser code or public repositories.</p>{key ? <div className="pay-new-key"><code>{key}</code><button onClick={() => navigator.clipboard?.writeText(key)}><i className="fa-regular fa-copy" /> Copy</button></div> : <div className="pay-key-hidden"><i className="fa-solid fa-lock" /> Your secret is only shown when it is created. Rotate the key if you no longer have it.</div>}<div className="pay-key-actions"><button className="pay-button pay-button-outline pay-button-small" onClick={rotateKey} disabled={working}>{working ? 'Please wait…' : key ? 'Generate another key' : 'Rotate / create new key'}</button><span>Prefix: {merchant.keyPrefix || 'mp_test_'}</span></div></div>
        <div className="pay-card"><div className="pay-card-heading"><div><span className="pay-eyebrow">QUICK START</span><h3>Make your first API request</h3></div></div><p>Send payment requests from your backend. The API secret must stay on your server.</p><CodeBlock>{`curl -X POST https://pay.mauzobora.co.tz/api/v1/payments \\\n  -H "Authorization: Bearer YOUR_SANDBOX_API_KEY" \\\n  -H "Idempotency-Key: order_12345" \\\n  -H "Content-Type: application/json" \\\n  -d '{
    "amount": 5000,
    "currency": "TZS",
    "phone": "2557XXXXXXXX",
    "customer_name": "Test Customer",
    "customer_email": "customer@example.com"
  }'`}</CodeBlock></div>
      </div>
      <aside className="pay-dashboard-side"><div className="pay-card"><span className="pay-eyebrow">INTEGRATION STATUS</span><h3>Ready for sandbox</h3><ul className="pay-check-list"><li><i className="fa-solid fa-circle-check" /> Merchant profile</li><li><i className="fa-solid fa-circle-check" /> API authentication</li><li><i className="fa-solid fa-circle-check" /> Payment initiation</li><li><i className="fa-solid fa-circle-check" /> Provider status verification</li></ul></div><div className="pay-card pay-help-card"><i className="fa-regular fa-life-ring" /><h3>Need integration help?</h3><p>Contact the Mauzobora Pay team for developer support.</p><a href="mailto:support@mauzobora.co.tz">Contact support <i className="fa-solid fa-arrow-up-right-from-square" /></a></div></aside>
    </div>}
  </div></section>;
}

function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [initialKey, setInitialKey] = useState('');
  useEffect(() => onAuthStateChanged(auth, next => { setUser(next); setAuthReady(true); }), []);
  async function logout() { await signOut(auth); }
  return <div className="pay-site"><Header user={user} onSignIn={() => setAuthOpen(true)} />
    <main>
      <section className="pay-hero"><div className="pay-wrap pay-hero-grid"><div className="pay-hero-copy"><div className="pay-hero-kicker"><span className="pay-live-dot" /> BUILT FOR TANZANIAN DEVELOPERS</div><h1>Payments, made<br /><em>simpler to integrate.</em></h1><p>One developer-friendly API for connecting your website or application to supported payment providers in Tanzania.</p><div className="pay-hero-actions"><button className="pay-button pay-button-primary" onClick={() => setAuthOpen(true)}>Start building <i className="fa-solid fa-arrow-right" /></button><a className="pay-link-light" href="#developers">Explore the API <i className="fa-solid fa-arrow-down" /></a></div><div className="pay-hero-foot"><span><i className="fa-solid fa-code" /> Developer-first API</span><span><i className="fa-solid fa-shield-halved" /> Server-side verification</span></div></div>
      <div className="pay-visual"><div className="pay-visual-glow" /><div className="pay-window"><div className="pay-window-bar"><span /><span /><span /><small>payment.request</small></div><div className="pay-window-body"><div className="pay-code-line"><b>POST</b> /api/v1/payments</div><div className="pay-json"><span>{'{'}</span><p><i>"amount"</i>: <strong>5000</strong>,</p><p><i>"currency"</i>: <strong>"TZS"</strong>,</p><p><i>"phone"</i>: <strong>"2557XXXXXXXX"</strong></p><span>{'}'}</span></div><div className="pay-response"><span><i className="fa-solid fa-circle-check" /> PAYMENT REQUEST ACCEPTED</span><b>reference: MBZ-••••••••</b><small>status: pending</small></div></div></div><div className="pay-floating-card"><span className="pay-float-icon"><i className="fa-solid fa-arrow-right-arrow-left" /></span><div><b>One API</b><small>Multiple providers</small></div><i className="fa-solid fa-check pay-float-check" /></div></div></div></section>
      <section className="pay-trust-strip"><div className="pay-wrap"><span>PAYMENT INFRASTRUCTURE FOR</span><b>Online stores</b><b>Digital services</b><b>Booking platforms</b><b>Software businesses</b></div></section>
      <section className="pay-platform section-pad" id="platform"><div className="pay-wrap"><div className="pay-section-intro"><span className="pay-eyebrow">THE PLATFORM</span><h2>One integration.<br /><em>A simpler payment flow.</em></h2><p>Integrate once and use a consistent API to initiate and verify payments through connected providers.</p></div><div className="pay-feature-grid"><article><span><i className="fa-solid fa-plug" /></span><h3>Unified API</h3><p>Use one consistent request format instead of building a separate integration for every provider.</p></article><article><span><i className="fa-solid fa-mobile-screen-button" /></span><h3>Mobile money ready</h3><p>Start with supported Tanzanian mobile-money payment flows through our provider integration.</p></article><article><span><i className="fa-solid fa-circle-check" /></span><h3>Verified payment status</h3><p>Payment status is checked server-to-server. A browser redirect alone never confirms a payment.</p></article><article><span><i className="fa-solid fa-chart-line" /></span><h3>Merchant workspace</h3><p>Manage your integration credentials and follow the developer setup from one dashboard.</p></article></div></div></section>
      <section className="pay-developers section-pad" id="developers"><div className="pay-wrap pay-dev-grid"><div><span className="pay-eyebrow">FOR DEVELOPERS</span><h2>Get started with<br /><em>a few API calls.</em></h2><p>Create a sandbox account, generate your API key and make payment requests from your backend. Keep your secret key private.</p><button className="pay-button pay-button-dark" onClick={() => setAuthOpen(true)}>Open developer dashboard <i className="fa-solid fa-arrow-right" /></button></div><div className="pay-doc-card"><div className="pay-doc-top"><span>API QUICK REFERENCE</span><span className="pay-doc-version">v1</span></div><div className="pay-doc-row"><span>BASE URL</span><code>https://pay.mauzobora.co.tz/api/v1</code></div><div className="pay-doc-row"><span>CREATE PAYMENT</span><code>POST /payments</code></div><div className="pay-doc-row"><span>CHECK STATUS</span><code>GET /payments?reference=…</code></div><div className="pay-doc-row"><span>AUTHENTICATION</span><code>Bearer API_KEY</code></div><div className="pay-doc-note"><i className="fa-solid fa-circle-info" /> Sandbox credentials are separate from live credentials. Never place API secrets in frontend JavaScript.</div></div></div></section>
      <section className="pay-security section-pad" id="security"><div className="pay-wrap pay-security-inner"><div><span className="pay-eyebrow">SECURITY BY DESIGN</span><h2>Payments should be<br /><em>verified, not assumed.</em></h2></div><div className="pay-security-points"><p><i className="fa-solid fa-lock" /> API credentials are checked on the server.</p><p><i className="fa-solid fa-server" /> Provider secrets never reach the browser.</p><p><i className="fa-solid fa-shield-halved" /> Successful payments require provider-side verification.</p><p><i className="fa-solid fa-database" /> Merchant transactions are stored separately from Mauzobora shop records.</p></div></div></section>
      <section className="pay-portal-anchor" id="portal">{authReady && user ? <Dashboard user={user} onClose={logout} initialKey={initialKey} /> : <div className="pay-wrap pay-portal-cta"><div><span className="pay-eyebrow">MERCHANT PORTAL</span><h2>Build with Mauzobora Pay.</h2><p>Create a sandbox account and get your integration credentials.</p></div><button className="pay-button pay-button-primary" onClick={() => setAuthOpen(true)}>Access dashboard <i className="fa-solid fa-arrow-right" /></button></div>}</section>
    </main>
    <footer className="pay-footer"><div className="pay-wrap pay-footer-inner"><Brand /><span>© {new Date().getFullYear()} Mauzobora Pay. A Mauzobora service.</span><a href="https://mauzobora.co.tz">Mauzobora.co.tz <i className="fa-solid fa-arrow-up-right-from-square" /></a></div></footer>
    {authOpen && <AuthPanel onClose={() => setAuthOpen(false)} onSuccess={(nextUser, createdKey) => { setInitialKey(createdKey || ''); setAuthOpen(false); setTimeout(() => document.getElementById('portal')?.scrollIntoView({ behavior: 'smooth' }), 100); }} />}
  </div>;
}

createRoot(document.getElementById('pay-root')).render(<React.StrictMode><App /></React.StrictMode>);
