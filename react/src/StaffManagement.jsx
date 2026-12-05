import React, { useEffect, useState } from 'react';

const PERMISSIONS = [
  ['pos', 'Point of Sale', 'Record sales and update stock during checkout'],
  ['products', 'Products & stock', 'Add, edit, restock and remove products'],
  ['customers', 'Customers', 'Manage customer details and balances'],
  ['sales', 'Sales records', 'View sales and process refunds'],
  ['expenses', 'Expenses', 'Record and manage business expenses'],
  ['reports', 'Financial reports', 'View revenue, costs and profit reports'],
  ['settings', 'Shop settings', 'Edit business details and receipt settings']
];

export default function StaffManagement({ user, notify }) {
  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [permissions, setPermissions] = useState(['pos']);
  const [editing, setEditing] = useState(null);

  const request = async payload => {
    const token = await user.getIdToken();
    const response = await fetch('/api/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.success) throw new Error(result.message || 'The request could not be completed.');
    return result;
  };

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await request({ action: 'list' });
      setWorkers(result.workers || []);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refresh(); }, [user.uid]);

  const toggle = (current, setter, key) => setter(value =>
    value.includes(key) ? value.filter(item => item !== key) : [...value, key]
  );

  const createWorker = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await request({ action: 'create', name, email, password, permissions });
      setName('');
      setEmail('');
      setPassword('');
      setPermissions(['pos']);
      await refresh();
      notify('Worker account created. Share the login details securely.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  };

  const saveAccess = async () => {
    if (!editing) return;
    setBusy(true);
    setError('');
    try {
      await request({ action: 'update', uid: editing.uid, permissions: editing.permissions });
      setEditing(null);
      await refresh();
      notify('Permissions updated. The worker must sign in again for the changes to take effect.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async worker => {
    setBusy(true);
    setError('');
    try {
      await request({ action: worker.active ? 'disable' : 'enable', uid: worker.uid });
      await refresh();
      notify(worker.active ? 'Worker access disabled.' : 'Worker access enabled.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  };

  const removeWorker = async worker => {
    if (!window.confirm('Permanently delete the login for ' + worker.name + '?')) return;
    setBusy(true);
    setError('');
    try {
      await request({ action: 'delete', uid: worker.uid });
      await refresh();
      notify('Worker account deleted.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="staff-page">
    <div className="page-heading">
      <div><span className="eyebrow">MAUZOBORA</span><h1>Workers & access</h1><p>Create staff logins and control which parts of your shop each person can use.</p></div>
    </div>
    <div className="staff-intro">
      <div><b>You're in control of your shop</b><p>Each worker gets their own email and password. Their access is limited to the permissions you select.</p></div>
      <span>{workers.length} worker{workers.length === 1 ? '' : 's'}</span>
    </div>
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    <div className="staff-layout">
      <form className="panel staff-create" onSubmit={createWorker}>
        <div className="panel-title"><div><h2>Add a worker</h2><p>Create a separate login for a team member.</p></div></div>
        <label className="field"><span>Worker's full name</span><input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Asha Juma" required maxLength={80}/></label>
        <label className="field"><span>Email address</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="worker@example.com" required/></label>
        <label className="field"><span>Temporary password</span><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" minLength={6} required/></label>
        <div className="staff-permissions"><b>Choose access</b><p>Select the areas this worker is allowed to use.</p>
          {PERMISSIONS.map(([key, label, description]) => <label className="permission-option" key={key}>
            <input type="checkbox" checked={permissions.includes(key)} onChange={() => toggle(permissions, setPermissions, key)}/>
            <span><b>{label}</b><small>{description}</small></span>
          </label>)}
        </div>
        <button className="btn btn-primary btn-full" disabled={busy || !permissions.length}>{busy ? 'Creating account…' : 'Create worker account'}</button>
        <small className="staff-security-note">Give the login details directly to the worker. They can change their password after signing in.</small>
      </form>
      <section className="panel staff-list">
        <div className="panel-title"><div><h2>Your workers</h2><p>Manage existing staff accounts.</p></div></div>
        {loading ? <div className="empty-state">Loading worker accounts…</div> : workers.length ? workers.map(worker => <article className="worker-card" key={worker.uid}>
          <div className="worker-main">
            <span className="worker-avatar">{(worker.name || worker.email || 'W').slice(0, 1).toUpperCase()}</span>
            <div><b>{worker.name}</b><small>{worker.email}</small></div>
            <span className={'pill ' + (worker.active ? 'pill-good' : 'pill-muted')}>{worker.active ? 'Active' : 'Disabled'}</span>
          </div>
          {editing?.uid === worker.uid ? <div className="worker-edit-access">
            <b>Permissions</b>
            {PERMISSIONS.map(([key, label]) => <label key={key}><input type="checkbox" checked={editing.permissions.includes(key)} onChange={() => setEditing(current => ({ ...current, permissions: current.permissions.includes(key) ? current.permissions.filter(x => x !== key) : [...current.permissions, key] }))}/>{label}</label>)}
            <div className="table-actions"><button type="button" className="text-btn" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="text-btn" disabled={busy || !editing.permissions.length} onClick={saveAccess}>Save access</button></div>
          </div> : <>
            <div className="worker-access-tags">{(worker.permissions || []).map(key => <span key={key}>{PERMISSIONS.find(item => item[0] === key)?.[1] || key}</span>)}</div>
            <div className="worker-actions">
              <button type="button" className="text-btn" onClick={() => setEditing({ uid: worker.uid, permissions: worker.permissions || [] })}>Edit access</button>
              <button type="button" className="text-btn" disabled={busy} onClick={() => changeStatus(worker)}>{worker.active ? 'Disable' : 'Enable'}</button>
              <button type="button" className="text-btn danger-text" disabled={busy} onClick={() => removeWorker(worker)}>Delete</button>
            </div>
          </>}
        </article>) : <div className="staff-empty"><span>＋</span><b>No workers added yet</b><p>Create a worker account to give your team access to selected shop tools.</p></div>}
      </section>
    </div>
  </div>;
}
