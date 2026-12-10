import crypto from "node:crypto";
import { adminDb, adminAuth, FieldValue } from "../../lib/admin.js";

function makeKey() {
  return "mp_test_" + crypto.randomBytes(32).toString("hex");
}
function hashKey(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
async function authenticatedUser(req, res) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  if (!token) {
    res.status(401).json({ success: false, message: "Sign in to access your merchant workspace." });
    return null;
  }
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    res.status(401).json({ success: false, message: "Your session has expired. Please sign in again." });
    return null;
  }
}
function publicMerchant(data, uid) {
  return {
    merchantId: uid,
    businessName: data.businessName,
    email: data.email,
    mode: data.mode || "test",
    status: data.status || "sandbox",
    keyPrefix: data.keyPrefix || "mp_test_",
    createdAt: data.createdAt || null
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }
  try {
    const user = await authenticatedUser(req, res);
    if (!user) return;
    const merchantRef = adminDb.collection("payMerchants").doc(user.uid);
    const merchantSnap = await merchantRef.get();

    if (req.method === "GET") {
      return res.status(200).json({
        success: true,
        merchant: merchantSnap.exists ? publicMerchant(merchantSnap.data(), user.uid) : null
      });
    }

    const action = String(req.body?.action || "create");
    if (action === "create") {
      const businessName = String(req.body?.businessName || "").trim().slice(0, 100);
      if (!businessName) {
        return res.status(400).json({ success: false, message: "Enter your business or project name." });
      }
      if (merchantSnap.exists) {
        return res.status(200).json({ success: true, merchant: publicMerchant(merchantSnap.data(), user.uid), alreadyExists: true });
      }
      const apiKey = makeKey();
      const keyHash = hashKey(apiKey);
      const merchant = {
        businessName,
        email: String(user.email || "").trim().toLowerCase(),
        mode: "test",
        status: "sandbox",
        keyPrefix: "mp_test_",
        activeKeyHash: keyHash,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      };
      const batch = adminDb.batch();
      batch.set(merchantRef, merchant);
      batch.set(adminDb.collection("payApiKeys").doc(keyHash), {
        merchantId: user.uid,
        mode: "test",
        active: true,
        createdAt: FieldValue.serverTimestamp()
      });
      await batch.commit();
      return res.status(201).json({ success: true, merchant: publicMerchant(merchant, user.uid), apiKey });
    }

    if (action === "rotate") {
      if (!merchantSnap.exists) {
        return res.status(404).json({ success: false, message: "Create your merchant workspace first." });
      }
      const oldHash = merchantSnap.data().activeKeyHash;
      const apiKey = makeKey();
      const keyHash = hashKey(apiKey);
      const batch = adminDb.batch();
      if (oldHash) batch.set(adminDb.collection("payApiKeys").doc(oldHash), { active: false, revokedAt: FieldValue.serverTimestamp() }, { merge: true });
      batch.set(adminDb.collection("payApiKeys").doc(keyHash), {
        merchantId: user.uid,
        mode: "test",
        active: true,
        createdAt: FieldValue.serverTimestamp()
      });
      batch.update(merchantRef, {
        activeKeyHash: keyHash,
        keyPrefix: "mp_test_",
        updatedAt: FieldValue.serverTimestamp()
      });
      await batch.commit();
      return res.status(200).json({ success: true, merchant: publicMerchant(merchantSnap.data(), user.uid), apiKey });
    }

    return res.status(400).json({ success: false, message: "Unknown merchant action." });
  } catch (error) {
    console.error("Mauzobora Pay merchant API error:", error);
    return res.status(500).json({ success: false, message: "Unable to access the merchant workspace right now." });
  }
}
