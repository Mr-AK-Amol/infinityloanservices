const { getConsultancyFee, validatePromoCode } = require("../lib/promo");
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ success:false, message:"Method not allowed." }); }
  let payload=req.body;
  if(typeof payload==="string"){try{payload=JSON.parse(payload)}catch{return res.status(400).json({success:false,valid:false,message:"Invalid request."})}}
  if(!payload||typeof payload!=="object"||Array.isArray(payload)) return res.status(400).json({success:false,valid:false,message:"Invalid request."});
  const mode=String(payload.promoChoice||"Yes").trim().toLowerCase();
  if(!["yes","aamin khan"].includes(mode)) return res.status(400).json({success:false,valid:false,message:"Select YES to verify a promo code."});
  const applicationPlan=String(payload.applicationPlan||"professional").trim().toLowerCase();
  if(applicationPlan==="free") return res.status(400).json({success:false,valid:false,message:"Promo codes are not required for the Free Application plan."});
  const baseFee=getConsultancyFee(mode, applicationPlan);
  const promo=validatePromoCode(payload.promoCode,new Date(),baseFee,mode);
  if(!promo.valid) return res.status(400).json({success:false,...promo,message:"This promo code is invalid or expired."});
  // Return the verified employee label so the customer-facing confirmation is meaningful.
  const { valid, code, employee, discountPercent, baseConsultancyFee, discountAmount, finalConsultancyFee, paymentWaived } = promo;
  return res.status(200).json({success:true, valid, code, employee, discountPercent, baseConsultancyFee, discountAmount, finalConsultancyFee, paymentWaived});
};
