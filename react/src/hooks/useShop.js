import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase.js';
import { loadShopData, saveShopData, recordSale as persistSale, getSubscription, subscriptionRequest, emptyShop } from '../lib/shopData.js';

const copy = value => JSON.parse(JSON.stringify(value));

export function useShop() {
  const [user, setUser] = useState(null);
  const [ownerUid, setOwnerUid] = useState(null);
  const [isOwner, setIsOwner] = useState(true);
  const [permissions, setPermissions] = useState([]);
  const [data, setData] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const hydrated = useRef(false);
  const previous = useRef(null);
  const saveTimer = useRef(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async nextUser => {
      if (!active) return;
      setUser(nextUser);
      setError('');
      hydrated.current = false;
      previous.current = null;
      setData(null);
      setSubscription(null);
      setOwnerUid(null);
      setIsOwner(true);
      setPermissions([]);

      if (!nextUser) {
        setLoading(false);
        setStatus('');
        return;
      }

      setLoading(true);
      try {
        const tokenResult = await nextUser.getIdTokenResult();
        const owner = tokenResult.claims.shopOwnerUid || nextUser.uid;
        const ownerAccount = !tokenResult.claims.shopOwnerUid;
        const grants = Array.isArray(tokenResult.claims.shopPermissions) ? tokenResult.claims.shopPermissions : [];
        if (!active) return;

        setOwnerUid(owner);
        setIsOwner(ownerAccount);
        setPermissions(grants);

        let sub = null;
        if (ownerAccount) {
          try {
            const response = await subscriptionRequest(await nextUser.getIdToken(), { action: 'me' });
            sub = response.sub || null;
          } catch {
            sub = await getSubscription(owner).catch(() => null);
          }
        } else {
          sub = await getSubscription(owner).catch(() => null);
        }

        const access = { isOwner: ownerAccount, permissions: grants, canMigrate: sub?.status === 'active' && Number(sub?.expiresAtMs) > Date.now() };
        let shop;
        try {
          shop = await loadShopData(owner, nextUser.displayName || 'My Shop', access);
        } catch (cause) {
          if (cause?.code !== 'permission-denied' || (sub?.status === 'active' && Number(sub?.expiresAtMs) > Date.now())) throw cause;
          shop = emptyShop(nextUser.displayName || 'My Shop');
        }

        if (!active) return;
        previous.current = copy(shop);
        setData(shop);
        setSubscription(sub);
        hydrated.current = true;
      } catch (cause) {
        if (active) setError(cause?.code === 'permission-denied'
          ? 'Your account cannot access shop data yet. Check your subscription and Firestore rules.'
          : 'Could not load your shop. Check your connection and try again.');
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
      clearTimeout(saveTimer.current);
    };
  }, []);

  useEffect(() => {
    const paid = subscription?.status === 'active'
      && Number(subscription?.expiresAtMs) > Date.now()
      && ['basic', 'premium', 'ultra', 'duka', 'biashara'].includes(subscription?.plan);
    if (!user || !data || !hydrated.current || !paid) return;
    if (JSON.stringify(data) === JSON.stringify(previous.current)) return;

    clearTimeout(saveTimer.current);
    setStatus(navigator.onLine ? 'Changes pending' : 'Offline');
    saveTimer.current = setTimeout(async () => {
      const snapshot = copy(data);
      try {
        await saveShopData(ownerUid || user.uid, snapshot, previous.current, { isOwner, permissions });
        previous.current = snapshot;
        setStatus('Saved');
      } catch (cause) {
        console.error('Mauzobora save failed:', cause);
        setStatus('Not saved');
        setError('Some changes could not be saved. Check your connection and try again.');
      }
    }, 350);

    return () => clearTimeout(saveTimer.current);
  }, [user, data, subscription, ownerUid, isOwner, permissions]);

  const recordSale = async sale => {
    if (!user || !ownerUid) throw new Error('Your shop session is not ready. Please sign in again.');
    const result = await persistSale(ownerUid, sale);
    setData(current => {
      if (!current) return current;
      const next = copy(current);
      result.stockUpdates.forEach(item => {
        const product = next.products.find(entry => entry.id === item.id);
        if (product) product.stock = item.stock;
      });
      if (result.sale.pay === 'Credit') {
        const customer = next.customers.find(entry => entry.id === result.sale.cust);
        if (customer) customer.bal = (Number(customer.bal) || 0) + Number(result.sale.total || 0);
      }
      next.sales.push(result.sale);
      next.next = result.sale.no + 1;
      previous.current = copy(next);
      return next;
    });
    setStatus('Saved');
    return result.sale;
  };

  return { user, data, setData, subscription, setSubscription, loading, status, error, setError, ownerUid, isOwner, permissions, recordSale };
}
