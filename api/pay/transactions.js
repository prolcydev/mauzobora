import { adminDb, adminAuth } from "../../lib/admin.js";
export default async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET")return res.status(405).json({success:false,message:"Method not allowed."});
 const token=String(req.headers.authorization||"").replace(/^Bearer\\s+/i,"");
 if(!token)return res.status(401).json({success:false,message:"Sign in required."});
 try{
  const user=await adminAuth.verifyIdToken(token);
  const snap=await adminDb.collection("payTransactions").where("merchantId","==",user.uid).get();
  const transactions=snap.docs.map(d=>{const x=d.data();return {reference:x.reference,amount:x.amount,currency:x.currency,phone:x.phone,status:x.status,mode:x.mode,createdAtMs:x.createdAtMs||0};}).sort((a,b)=>b.createdAtMs-a.createdAtMs).slice(0,100);
  return res.status(200).json({success:true,transactions});
 }catch(e){return res.status(401).json({success:false,message:"Unable to verify merchant session."});}
}