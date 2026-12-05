import { adminDb, adminAuth, FieldValue } from "../lib/admin.js";

function normalizePhone(value) {
  const input = String(value || "").trim().replace(/[\s()-]/g, "");
  if (/^0[67]\d{8}$/.test(input)) return "+255" + input.slice(1);
  if (/^255[67]\d{8}$/.test(input)) return "+" + input;
  if (/^\+255[67]\d{8}$/.test(input)) return input;
  return null;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ success: false, message: "Please sign in again." });

  try {
    const user = await adminAuth.verifyIdToken(token, true);
    const phone = normalizePhone(req.body?.phone);
    const businessName = String(req.body?.businessName || "").trim().slice(0, 100);
    if (!phone) {
      return res.status(400).json({ success: false, message: "Enter a valid Tanzanian phone number, e.g. 0712345678 or +255712345678." });
    }

    await adminDb.doc("users/" + user.uid + "/data/contact").set({
      phone,
      businessName,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    return res.json({ success: true, phone });
  } catch (error) {
    if (error.code === "auth/id-token-expired" || error.code === "auth/argument-error") {
      return res.status(401).json({ success: false, message: "Your session has expired. Please sign in again." });
    }
    console.error("Mauzobora profile API error:", error);
    return res.status(500).json({ success: false, message: "Could not save your contact details. Please try again." });
  }
}
