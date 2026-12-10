import crypto from "node:crypto";
import { adminDb, FieldValue } from "../../lib/admin.js";
import {
  initiateMobileMoney, checkStatus, classify,
  normalizeTanzaniaPhone, newReference, SplashPayConfigError
} from "../../lib/splashpay.js";

function hashKey(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Cache-Control", "no-store");
}
async function getMerchant(req, res) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    res.status(401).json({ success: false, error: "missing_api_key", message: "Provide your API key in the Authorization header." });
    return null;
  }
  const keyHash = hashKey(token);
  const keySnap = await adminDb.collection("payApiKeys").doc(keyHash).get();
  if (!keySnap.exists || keySnap.data().active !== true) {
    res.status(401).json({ success: false, error: "invalid_api_key", message: "The API key is invalid or has been revoked." });
    return null;
  }
  const key = keySnap.data();
  const merchantSnap = await adminDb.collection("payMerchants").doc(key.merchantId).get();
  if (!merchantSnap.exists) {
    res.status(401).json({ success: false, error: "merchant_not_found", message: "The merchant account is unavailable." });
    return null;
  }
  return { id: key.merchantId, key, data: merchantSnap.data() };
}
async function updateLiveStatus(reference, transaction) {
  const result = await checkStatus(reference);
  const body = result.data || {};
  const payment = body.data || {};
  if (body.code === "PAYMENT_NOT_FOUND") return { status: "PENDING" };
  if (!result.ok || body.status !== "success" || !payment.status) {
    return { status: "PENDING", temporarilyUnavailable: true };
  }
  const mismatch = payment.reference !== reference ||
    String(payment.currency || "").toUpperCase() !== "TZS" ||
    Number(payment.amount) !== Number(transaction.amount);
  const mapped = classify(payment.status);
  if (mapped === "COMPLETED" && mismatch) {
    await adminDb.collection("payTransactions").doc(reference).update({
      status: "FLAGGED", flagReason: "provider reference, currency or amount mismatch",
      updatedAt: FieldValue.serverTimestamp()
    });
    return { status: "FLAGGED" };
  }
  await adminDb.collection("payTransactions").doc(reference).update({
    status: mapped,
    providerStatus: payment.status,
    providerReference: payment.provider_reference || transaction.providerReference || null,
    ...(mapped === "COMPLETED" ? { completedAt: FieldValue.serverTimestamp() } : {}),
    updatedAt: FieldValue.serverTimestamp()
  });
  return { status: mapped };
}

export default async function handler(req, res) {
  cors(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST" && req.method !== "GET") {
    return res.status(405).json({ success: false, error: "method_not_allowed" });
  }
  try {
    const merchant = await getMerchant(req, res);
    if (!merchant) return;

    if (req.method === "POST") {
      const body = req.body || {};
      const amount = Number(body.amount);
      const currency = String(body.currency || "TZS").toUpperCase();
      const phone = normalizeTanzaniaPhone(body.phone);
      const customerName = String(body.customer_name || "Online customer").trim().slice(0, 100);
      const customerEmail = String(body.customer_email || "").trim().slice(0, 160);
      if (!Number.isSafeInteger(amount) || amount < 1000 || amount > 50000000) {
        return res.status(400).json({ success: false, error: "invalid_amount", message: "Amount must be a whole TZS value between 1,000 and 50,000,000." });
      }
      if (currency !== "TZS") {
        return res.status(400).json({ success: false, error: "unsupported_currency", message: "Only TZS is currently supported." });
      }
      if (!phone) {
        return res.status(400).json({ success: false, error: "invalid_phone", message: "Use a valid Tanzanian mobile number, for example 2557XXXXXXXX." });
      }
      const idempotencyKey = String(req.headers["idempotency-key"] || "").trim();
      if (!/^[A-Za-z0-9._:-]{8,100}$/.test(idempotencyKey)) {
        return res.status(400).json({ success: false, error: "idempotency_key_required", message: "Provide an Idempotency-Key header (8–100 letters, numbers, dots, underscores, colons or hyphens)." });
      }
      const reference = newReference();
      const isLive = merchant.key.mode === "live" && merchant.data.mode === "live" && process.env.MAUZOBORA_PAY_LIVE_ENABLED === "true";
      const record = {
        reference,
        merchantId: merchant.id,
        amount,
        currency: "TZS",
        phone,
        customerName,
        customerEmail,
        provider: "splashpay",
        mode: isLive ? "live" : "test",
        status: "PENDING",
        createdAt: FieldValue.serverTimestamp(),
        createdAtMs: Date.now(),
        updatedAt: FieldValue.serverTimestamp()
      };
      const idempotencyRef = adminDb.collection("payIdempotency").doc(hashKey(merchant.id + ":" + idempotencyKey));
      const transactionRef = adminDb.collection("payTransactions").doc(reference);
      const reservation = await adminDb.runTransaction(async tx => {
        const existing = await tx.get(idempotencyRef);
        if (existing.exists) return { reference: existing.data().reference, reused: true };
        tx.create(idempotencyRef, {
          merchantId: merchant.id,
          reference,
          amount,
          currency,
          phone,
          createdAt: FieldValue.serverTimestamp()
        });
        tx.create(transactionRef, record);
        return { reference, reused: false };
      });
      if (reservation.reused) {
        const existingSnap = await adminDb.collection("payTransactions").doc(reservation.reference).get();
        if (!existingSnap.exists) {
          return res.status(409).json({ success: false, error: "idempotency_conflict", message: "This idempotency key is already reserved. Use a new key." });
        }
        const existing = existingSnap.data();
        if (Number(existing.amount) !== amount || existing.currency !== currency || existing.phone !== phone) {
          return res.status(409).json({ success: false, error: "idempotency_payload_mismatch", message: "This idempotency key was already used with different payment details." });
        }
        return res.status(200).json({
          success: true,
          reused: true,
          test_mode: existing.mode === "test",
          reference: existing.reference,
          status: existing.status,
          message: "Existing payment returned for this idempotency key.",
          status_url: "https://pay.mauzobora.co.tz/api/v1/payments?reference=" + encodeURIComponent(existing.reference)
        });
      }

      if (!isLive) {
        return res.status(201).json({
          success: true,
          test_mode: true,
          reference,
          status: "PENDING",
          message: "Sandbox payment created. No money has been charged.",
          status_url: "https://pay.mauzobora.co.tz/api/v1/payments?reference=" + encodeURIComponent(reference)
        });
      }

      const result = await initiateMobileMoney({
        amount, reference, phone,
        customerName,
        customerEmail: customerEmail || merchant.data.email
      });
      const response = result.data || {};
      const accepted = result.ok && response.status === "success" && response.data?.reference === reference;
      if (!accepted) {
        await adminDb.collection("payTransactions").doc(reference).update({
          status: "FAILED",
          providerError: String(response.message || "Provider rejected the request").slice(0, 300),
          updatedAt: FieldValue.serverTimestamp()
        });
        return res.status(502).json({ success: false, error: "provider_rejected", reference, message: response.message || "The payment provider could not start this payment." });
      }
      await adminDb.collection("payTransactions").doc(reference).update({
        providerReference: response.data.provider_reference || null,
        channel: response.data.channel || null,
        updatedAt: FieldValue.serverTimestamp()
      });
      return res.status(201).json({
        success: true, test_mode: false, reference, status: "PENDING",
        message: "Payment request sent. Awaiting provider confirmation.",
        status_url: "https://pay.mauzobora.co.tz/api/v1/payments?reference=" + encodeURIComponent(reference)
      });
    }

    const reference = String(req.query?.reference || "").trim();
    if (!reference || reference.includes("/")) {
      return res.status(400).json({ success: false, error: "reference_required", message: "Provide a payment reference in the reference query parameter." });
    }
    const transactionRef = adminDb.collection("payTransactions").doc(reference);
    const transactionSnap = await transactionRef.get();
    if (!transactionSnap.exists || transactionSnap.data().merchantId !== merchant.id) {
      return res.status(404).json({ success: false, error: "payment_not_found", message: "No payment with that reference was found for this merchant." });
    }
    const transaction = transactionSnap.data();
    let status = transaction.status;
    if (status === "PENDING" && transaction.mode === "test" && Date.now() - transaction.createdAtMs >= 8000) {
      status = "COMPLETED";
      await transactionRef.update({
        status,
        testSimulation: true,
        completedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
    } else if (status === "PENDING" && transaction.mode === "live") {
      const checked = await updateLiveStatus(reference, transaction);
      status = checked.status;
    }
    const latest = await transactionRef.get();
    const finalData = latest.data() || transaction;
    return res.status(200).json({
      success: true,
      reference,
      status,
      amount: finalData.amount,
      currency: finalData.currency,
      test_mode: finalData.mode === "test",
      simulated: finalData.testSimulation === true,
      created_at: finalData.createdAtMs
    });
  } catch (error) {
    if (error instanceof SplashPayConfigError) {
      return res.status(503).json({ success: false, error: "provider_not_configured", message: "The payment provider is not configured for live processing." });
    }
    console.error("Mauzobora Pay payment API error:", error);
    return res.status(500).json({ success: false, error: "server_error", message: "Unable to process this request right now." });
  }
}
