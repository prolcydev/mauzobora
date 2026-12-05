import { collection, doc, getDoc, getDocs, runTransaction, setDoc, writeBatch } from 'firebase/firestore';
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
    if (access.isOwner && access.canMigrate) {
      await saveShopData(uid, data, null, access);
      await setDoc(userDoc('data', 'meta'), { next: data.next }, { merge: true });
    }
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
      value: { set: data.set },
      merge: true
    });
  }

  for (let offset = 0; offset < operations.length; offset += 400) {
    const batch = writeBatch(db);
    operations.slice(offset, offset + 400).forEach(operation => {
      if (operation.type === 'delete') batch.delete(operation.ref);
      else if (operation.merge) batch.set(operation.ref, operation.value, { merge: true });
      else batch.set(operation.ref, operation.value);
    });
    await batch.commit();
  }
}

export async function recordSale(uid, sale) {
  return runTransaction(db, async transaction => {
    const metaRef = doc(db, 'users', uid, 'data', 'meta');
    const metaSnapshot = await transaction.get(metaRef);
    if (!metaSnapshot.exists()) throw new Error('Shop setup is not ready for sales yet. Ask the shop owner to open the workspace first.');

    const productRefs = sale.items.map(item => doc(db, 'users', uid, 'products', item.pid));
    const productSnapshots = [];
    for (const ref of productRefs) productSnapshots.push(await transaction.get(ref));

    let customerRef = null;
    let customerSnapshot = null;
    if (sale.pay === 'Credit' && sale.cust) {
      customerRef = doc(db, 'users', uid, 'customers', sale.cust);
      customerSnapshot = await transaction.get(customerRef);
      if (!customerSnapshot.exists()) throw new Error('The selected customer could not be found.');
    }

    const productUpdates = productSnapshots.map((snapshot, index) => {
      if (!snapshot.exists()) throw new Error('A product in this sale no longer exists.');
      const item = sale.items[index];
      const stock = Number(snapshot.data().stock) || 0;
      if (Number(item.qty) > stock) throw new Error('Not enough stock for ' + item.name + '. Refresh the page and try again.');
      return { ref: snapshot.ref, stock: stock - Number(item.qty) };
    });

    const receiptNumber = Math.max(1, Number(metaSnapshot.data().next) || 1);
    const savedSale = { ...sale, no: receiptNumber };
    transaction.update(metaRef, { next: receiptNumber + 1 });
    productUpdates.forEach(item => transaction.update(item.ref, { stock: item.stock }));
    if (customerRef && customerSnapshot) {
      transaction.update(customerRef, { bal: (Number(customerSnapshot.data().bal) || 0) + Number(sale.total || 0) });
    }
    transaction.set(doc(db, 'users', uid, 'sales', sale.id), savedSale);
    return { sale: savedSale, stockUpdates: productUpdates.map(item => ({ id: item.ref.id, stock: item.stock })) };
  });
}

export async function getSubscription(uid) {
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
