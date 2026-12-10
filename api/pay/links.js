import crypto from "node:crypto";
import { adminDb, adminAuth, FieldValue } from "../../lib/admin.js";
async function userFrom(req,res){const token=String(req.headers.authorization||"").replace(/^Bearer\\s+/i,"");if(!token){res.status(401).json({success:false,message:"Sign in required."});return null;}try{return await adminAuth.verifyIdToken(token);}catch{res.status(401).json({success:false,message:"Session expired."});return null;}}
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"&&req.method!=="POST")return res.status(405).json({success:false,message:"Method not allowed."});
 try{
  const user=await userFrom(req,res);if(!user)return;
  const merchantRef=adminDb.collection("payMerchants").doc(user.uid),merchant=await merchantRef.get();
  if(!merchant.exists)return res.status(400).json({success:false,message:"Create your merchant workspace first."});
  if(req.method==="GET"){
   const snap=await adminDb.collection("payLinks").where("merchantId","==",user.uid).get();
   const items=snap.docs.map(d=>({id:d.id,...d.data(),url:"https://pay.mauzobora.co.tz/pay/"+d.id})).sort((a,b)=>(b.createdAtMs||0)-(a.createdAtMs||0));
   return res.status(200).json({success:true,links:items});
  }
  const title=String(req.body?.title||"").trim().slice(0,100),description=String(req.body?.description||"").trim().slice(0,250),amount=Number(req.body?.amount);
  if(!title)return res.status(400).json({success:false,message:"Enter a payment title."});
  if(!Number.isSafeInteger(amount)||amount<1000||amount>50000000)return res.status(400).json({success:false,message:"Amount must be between TZS 1,000 and 50,000,000."});
  const id=crypto.randomBytes(12).toString("hex");
  await adminDb.collection("payLinks").doc(id).set({merchantId:user.uid,title,description,amount,currency:"TZS",status:"active",createdAt:FieldValue.serverTimestamp(),createdAtMs:Date.now()});
  return res.status(201).json({success:true,id,url:"https://pay.mauzobora.co.tz/pay/"+id});
 }catch(e){console.error("Mauzobora Pay links API:",e);return res.status(500).json({success:false,message:"Unable to manage payment links."});}
}