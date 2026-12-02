import { adminDb, adminAuth, FieldValue } from "../lib/admin.js";

const ALLOWED = ["pos", "products", "customers", "sales", "expenses", "reports", "settings"];
const json = (res, status, body) => res.status(status).json(body);

async function verifiedUser(req, res) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  if (!token) { json(res, 401, { success: false, message: "Please sign in again." }); return null; }
  try { return await adminAuth.verifyIdToken(token); }
  catch { json(res, 401, { success: false, message: "Your session has expired. Please sign in again." }); return null; }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { success: false, message: "Method not allowed." });
  const actor = await verifiedUser(req, res);
  if (!actor) return;
  if (actor.shopOwnerUid || actor.shopRole === "worker") return json(res, 403, { success: false, message: "Only the shop owner can manage workers." });

  const sub = await adminDb.doc("subscriptions/" + actor.uid).get();
  const subscription = sub.exists ? sub.data() : {};
  if (subscription.status !== "active" || Number(subscription.expiresAtMs) <= Date.now()) {
    return json(res, 403, { success: false, message: "Activate your shop before managing workers." });
  }

  const action = String(req.body?.action || "");
  const staffRef = adminDb.collection("users").doc(actor.uid).collection("staff");

  try {
    if (action === "list") {
      const snapshot = await staffRef.orderBy("createdAt", "desc").get().catch(async () => staffRef.get());
      return json(res, 200, { success: true, workers: snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() })) });
    }

    if (action === "create") {
      const name = String(req.body?.name || "").trim().slice(0, 80);
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      const permissions = [...new Set((Array.isArray(req.body?.permissions) ? req.body.permissions : []).filter(p => ALLOWED.includes(p)))];
      if (!name || !email || password.length < 6 || !permissions.length) {
        return json(res, 400, { success: false, message: "Enter the worker's name, a valid email, a password of at least 6 characters and at least one permission." });
      }
      const worker = await adminAuth.createUser({ displayName: name, email, password, emailVerified: false, disabled: false });
      try {
        await adminAuth.setCustomUserClaims(worker.uid, { shopOwnerUid: actor.uid, shopRole: "worker", shopPermissions: permissions });
        await staffRef.doc(worker.uid).set({
          uid: worker.uid, name, email, permissions, active: true,
          createdAt: FieldValue.serverTimestamp(), createdBy: actor.uid
        });
      } catch (error) {
        await adminAuth.deleteUser(worker.uid).catch(() => {});
        throw error;
      }
      return json(res, 201, { success: true, worker: { uid: worker.uid, name, email, permissions, active: true } });
    }

    const uid = String(req.body?.uid || "");
    if (!uid) return json(res, 400, { success: false, message: "Worker account was not specified." });
    const workerRef = staffRef.doc(uid);
    const workerSnap = await workerRef.get();
    if (!workerSnap.exists) return json(res, 404, { success: false, message: "Worker not found." });

    if (action === "update") {
      const permissions = [...new Set((Array.isArray(req.body?.permissions) ? req.body.permissions : []).filter(p => ALLOWED.includes(p)))];
      if (!permissions.length) return json(res, 400, { success: false, message: "Select at least one permission." });
      const user = await adminAuth.getUser(uid);
      await adminAuth.setCustomUserClaims(uid, { ...(user.customClaims || {}), shopOwnerUid: actor.uid, shopRole: "worker", shopPermissions: permissions });
      await workerRef.set({ permissions, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return json(res, 200, { success: true });
    }

    if (action === "disable" || action === "enable") {
      const disabled = action === "disable";
      await adminAuth.updateUser(uid, { disabled });
      await workerRef.set({ active: !disabled, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
      return json(res, 200, { success: true });
    }

    if (action === "delete") {
      await adminAuth.deleteUser(uid);
      await workerRef.delete();
      return json(res, 200, { success: true });
    }

    return json(res, 400, { success: false, message: "Unsupported worker action." });
  } catch (error) {
    console.error("Worker management error:", error);
    const code = error?.code || "";
    const message = code === "auth/email-already-exists" ? "An account already exists with this email."
      : code === "auth/invalid-email" ? "Enter a valid email address."
      : code === "auth/invalid-password" ? "Use a password with at least 6 characters."
      : "The worker account could not be updated. Please try again.";
    return json(res, 400, { success: false, message });
  }
}
