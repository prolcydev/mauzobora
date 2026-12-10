import crypto from "node:crypto";
import { adminDb, FieldValue } from "../../lib/admin.js";
import { initiateMobileMoney, normalizeTanzaniaPhone, newReference, SplashPayConfigError } from "../../lib/splashpay.js";
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"&&req.method!=="POST")return res.status(405).json({success:false,message:"Method not allowed."});
 try{
  const id=String(req.method==="GET"?req.query?.id:req.body?.id||"").trim();
  if(!/^[a-f0-9]{24}$/.test(id))return res.status(400).json({success:false,message:"Invalid payment link."});
  const ref=adminDb.collection("payLinks").doc(id),snap=await ref.get();
  if(!snap.exists||snap.data().status!=="active")return res.status(404).json({success:false,message:"This payment link is unavailable."});
  const link=snap.data();
  if(req.method==="GET")return res.status(200).json({success:true,link:{title:link.title,description:link.description,amount:link.amount,currency:"TZS"}});
  const phone=normalizeTanzaniaPhone(req.body?.phone);
  if(!phone)return res.status(400).json({success:false,message:"Enter a valid Tanzanian mobile number."});
  const merchantSnap=await adminDb.collection("payMerchants").doc(link.merchantId).get();
  if(!merchantSnap.exists)return res.status(404).json({success:false,message:"Merchant account unavailable."});
  const merchant=merchantSnap.data(),reference=newReference(),testMode=!(merchant.mode==="live"&&process.env.MAUZOBORA_PAY_LIVE_ENABLED==="true");
  const txRef=adminDb.collection("payTransactions").doc(reference);
  await txRef.set({reference,merchantId:link.merchantId,paymentLinkId:id,amount:link.amount,currency:"TZS",phone,customerName:"Payment link customer",customerEmail:merchant.email||"",provider:"splashpay",mode:testMode?"test":"live",status:"PENDING",createdAt:FieldValue.serverTimestamp(),createdAtMs:Date.now(),updatedAt:FieldValue.serverTimestamp()});
  if(testMode)return res.status(201).json({success:true,reference,status:"PENDING",test_mode:true,message:"Sandbox checkout created. No money has been charged."});
  const result=await initiateMobileMoney({amount:link.amount,reference,phone,customerName:"Payment link customer",customerEmail:merchant.email||""});
  const body=result.data||{};
  if(!result.ok||body.status!=="success"||body.data?.reference!==reference){await txRef.update({status:"FAILED",updatedAt:FieldValue.serverTimestamp()});return res.status(502).json({success:false,message:body.message||"Payment provider could not start this payment."});}
  await txRef.update({providerReference:body.data.provider_reference||null,updatedAt:FieldValue.serverTimestamp()});
  return res.status(201).json({success:true,reference,status:"PENDING",test_mode:false,message:"Payment request sent. Awaiting provider confirmation."});
 }catch(e){if(e instanceof SplashPayConfigError)return res.status(503).json({success:false,message:"Live payment provider is not configured."});console.error("Mauzobora Pay checkout:",e);return res.status(500).json({success:false,message:"Unable to start checkout."});}
}