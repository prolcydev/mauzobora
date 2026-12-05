import { adminDb, adminAuth, FieldValue } from "../lib/admin.js";

const ADMIN_CONFIG = adminDb.doc("adminConfig/primary");

function bearer(req) {
  return String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
}

async function verifiedUser(req, res) {
  const token = bearer(req);
  if (!token) {
    res.status(401).json({ success: false, message: "Please sign in again." });
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(token, true);
  } catch {
    res.status(401).json({ success: false, message: "Your session has expired. Please sign in again." });
    return null;
  }
}

async function requireAdmin(req, res) {
  const user = await verifiedUser(req, res);
  if (!user) return null;
  if (user.role !== "admin") {
    res.status(403).json({ success: false, message: "Administrator access is required." });
    return null;
  }
  const config = await ADMIN_CONFIG.get();
  if (!config.exists || config.data().uid !== user.uid) {
    res.status(403).json({ success: false, message: "This account is not the registered Mauzobora administrator." });
    return null;
  }
  return user;
}

async function listAllAuthUsers() {
  const users = [];
  let pageToken;
  do {
    const page = await adminAuth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken && users.length < 10000);
  return users;
}

async function getUsers() {
  const [authUsers, subscriptions, config] = await Promise.all([
    listAllAuthUsers(),
    adminDb.collection("subscriptions").get(),
    ADMIN_CONFIG.get()
  ]);
  const adminUid = config.exists ? config.data().uid : null;
  const shopAccounts = authUsers.filter(account => account.uid !== adminUid);
  const subscriptionMap = new Map(subscriptions.docs.map(doc => [doc.id, doc.data()]));
  const records = await Promise.all(shopAccounts.map(async account => {
    const [meta, subscription] = await Promise.all([
      adminDb.doc("users/" + account.uid + "/data/meta").get(),
      Promise.resolve(subscriptionMap.get(account.uid) || null)
    ]);
    const sub = subscription || {};
    const expiresAtMs = Number(sub.expiresAtMs || 0);
    const paid = sub.status === "active" && expiresAtMs > Date.now()
      && ["basic", "premium", "ultra", "duka", "biashara"].includes(sub.plan);
    const business = meta.exists ? (meta.data().set?.name || "") : "";
    return {
      uid: account.uid,
      email: account.email || "",
      name: account.displayName || "",
      businessName: business || account.displayName || "—",
      createdAt: account.metadata.creationTime || null,
      lastSignInAt: account.metadata.lastSignInTime || null,
      disabled: account.disabled,
      plan: sub.plan || "bure",
      subscriptionStatus: paid ? "paid" : (sub.status === "active" ? "expired" : "free"),
      expiresAtMs,
      lastPaymentAmount: Number(sub.lastPaymentAmount || 0),
      lastPaymentReference: sub.lastPaymentReference || ""
    };
  }));
  records.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return records;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  try {
    const { action } = req.body || {};

    if (action === "setup-status") {
      const config = await ADMIN_CONFIG.get();
      return res.json({ success: true, configured: config.exists });
    }

    if (action === "bootstrap") {
      const user = await verifiedUser(req, res);
      if (!user) return;
      if (user.email_verified !== true) { return res.status(403).json({ success: false, message: "Verify admin@mauzobora.co.tz using the email verification link before completing administrator setup." }); }
      if (String(user.email || "").trim().toLowerCase() !== "admin@mauzobora.co.tz") { return res.status(403).json({ success: false, message: "Only admin@mauzobora.co.tz can create the first administrator account." }); }
      if (Date.now() / 1000 - Number(user.auth_time || 0) > 10 * 60) {
        return res.status(401).json({ success: false, message: "Please sign in again before setting up the administrator account." });
      }

      const reservation = await adminDb.runTransaction(async tx => {
        const current = await tx.get(ADMIN_CONFIG);
        if (current.exists) return false;
        tx.create(ADMIN_CONFIG, {
          uid: user.uid,
          email: user.email || "",
          createdAt: FieldValue.serverTimestamp()
        });
        return true;
      });
      if (!reservation) {
        return res.status(409).json({ success: false, message: "The Mauzobora administrator has already been set up. Sign in with that account." });
      }

      try {
        const account = await adminAuth.getUser(user.uid);
        await adminAuth.setCustomUserClaims(user.uid, { ...(account.customClaims || {}), role: "admin" });
      } catch (error) {
        await adminDb.runTransaction(async tx => {
          const current = await tx.get(ADMIN_CONFIG);
          if (current.exists && current.data().uid === user.uid) tx.delete(ADMIN_CONFIG);
        });
        throw error;
      }
      return res.json({ success: true, message: "Administrator account created." });
    }

    if (action === "users") {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      const users = await getUsers();
      return res.json({
        success: true,
        users,
        summary: {
          total: users.length,
          paid: users.filter(user => user.subscriptionStatus === "paid").length,
          expired: users.filter(user => user.subscriptionStatus === "expired").length,
          free: users.filter(user => user.subscriptionStatus === "free").length
        }
      });
    }

    return res.status(400).json({ success: false, message: "Unknown action." });
  } catch (error) {
    console.error("Mauzobora admin API error:", error);
    return res.status(500).json({ success: false, message: "A server error occurred. Please try again later." });
  }
}
