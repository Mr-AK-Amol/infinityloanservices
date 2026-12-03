const { validatePromoCode } = require("../lib/promo");

module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  let payload = req.body;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return res.status(400).json({ success: false, message: "Invalid promo validation request." });
    }
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return res.status(400).json({ success: false, message: "Invalid promo validation request." });
  }

  const result = validatePromoCode(payload.promoCode);
  if (!result.valid) {
    return res.status(400).json({ success: false, valid: false, message: result.message });
  }
  return res.status(200).json({ success: true, ...result });
};
