import { collection, doc, getDoc, getDocs, runTransaction, writeBatch } from 'firebase/firestore';
import { db } from './firebase.js';

const COLLECTIONS = ['products', 'customers', 'sales', 'expenses'];
const READ_PERMISSIONS = {
  products: ['products', 'pos'],
  customers: ['customers', 'pos', 'sales', 'reports'],
  sales: ['sales', 'reports'],
  expenses: ['expenses', 'reports']
};
const WRITE_PERMISSIONS = {
  products: ['products', 'pos'],
  customers: ['customers', 'pos'],
  sales: ['sales', 'pos'],
  expenses: ['expenses']
};

const emptyShop = name => ({
  set: { name: name || 'My Shop', phone: '', addr: '', tax: 0 },
  next: 1, products: [], customers: [], sales: [], expenses: []
});

export async function loadShopData(uid, displayName = 'My Shop', access = { isOwner: true, permissions: [] }) {
  const userDoc = (...parts) => doc(db, 'users', uid, ...parts);
  const canRead = name => access.isOwner || (access.permissions || []).some(permission => READ_PERMISSIONS[name].includes(permission));
  const readable = COLLECTIONS.filter(canRead);
  const [meta, ...snapshots] = await Promise.all([
    getDoc(userDoc('data', 'meta')),
    ...readable.map(name => getDocs(collection(db, 'users', uid, name)))
  ]);

  let data;
  if (meta.exists()) {
    data = { ...meta.data() };
    COLLECTIONS.forEach(name => {
      const index = readable.indexOf(name);
      data[name] = index < 0 ? [] : snapshots[index].docs.map(item => item.data());
    });
  } else {
    if (!access.isOwner) {
      throw new Error('The shop owner must open the workspace once to prepare the shop data for worker access.');
    }
    const [main, oldSales] = await Promise.all([
      getDoc(userDoc('data', 'main')),
      getDoc(userDoc('data', 'sales'))
    ]);
    data = main.exists()
      ? { ...main.data(), sales: oldSales.exists() ? oldSales.data().list || [] : [] }
      : emptyShop(displayName);
    COLLECTIONS.forEach(name => {
      data[name] ||= [];
      data[name] = data[name].map(item => ({ ...item, id: item.id || crypto.randomUUID() }));
    });
    data.next ||= 1;
    if (access.isOwner && access.canMigrate) await saveShopData(uid, data, null, access);
  }

  data.set ||= emptyShop(displayName).set;
  data.next ||= 1;
  COLLECTIONS.forEach(name => { data[name] ||= []; });
  data.sales.sort((a, b) => (a.no || 0) - (b.no || 0));
  data.products.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  data.customers.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return data;
}

export async function saveShopData(uid, data, previous = null, access = { isOwner: true, permissions: [] }) {
  const operations = [];
  const canWrite = name => access.isOwner || (access.permissions || []).some(permission => WRITE_PERMISSIONS[name].includes(permission));

  for (const name of COLLECTIONS.filter(canWrite)) {
    const current = new Map((data[name] || []).map(item => [String(item.id), item]));
    const old = new Map((previous?.[name] || []).map(item => [String(item.id), item]));
    for (const [id, item] of current) operations.push({ type: 'set', ref: doc(db, 'users', uid, name, id), value: item });
    for (const id of old.keys()) {
      if (!current.has(id)) operations.push({ type: 'delete', ref: doc(db, 'users', uid, name, id) });
    }
  }

  if (access.isOwner || (access.permissions || []).includes('settings')) {
    operations.push({
      type: 'set',
      ref: doc(db, 'users', uid, 'data', 'meta'),
      value: access.canMigrate ? { set: data.set, next: data.next } : { set: data.set },
      merge: true
    });
  }

  for (let offset = 0; offset < operations.length; offset += 400) {
    const batch = writeBatch(db);
    operations.slice(offset, offset + 400).forEach(operation => {
      if (operation.type === 'delete') batch.delete(operation.ref);
      else batch.set(operation.ref, operation.value, operation.merge ? { merge: true } : undefined);
    });
    await batch.commit();
  }
}

export async function reserveReceiptNumber(uid) {\n  const metaRef = doc(db, 'users', uid, 'data', 'meta');\n  return runTransaction(db, async transaction => {\n    const snapshot = await transaction.get(metaRef);\n    if (!snapshot.exists()) throw new Error('Shop setup is not ready for sales yet. Ask the shop owner to open the workspace first.');\n    const next = Math.max(1, Number(snapshot.data().next) || 1);\n    transaction.update(metaRef, { next: next + 1 });\n    return next;\n  });\n}\n\nexport async function getSubscription(uid) {
  const snapshot = await getDoc(doc(db, 'subscriptions', uid));
  return snapshot.exists() ? snapshot.data() : null;
}

export async function subscriptionRequest(idToken, payload) {
  const response = await fetch('/api/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + idToken },
    body: JSON.stringify(payload)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.message || 'The request could not be completed.');
  return result;
}

export { emptyShop };
