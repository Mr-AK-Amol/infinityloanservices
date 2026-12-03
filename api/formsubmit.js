// Vercel serverless proxy for FormSubmit.
// Keeps the FormSubmit request server-to-server so browsers do not block it with CORS.
const { CONSULTANCY_FEE, validatePromoCode } = require("../lib/promo");

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed." });
  }

  try {
    let payload = req.body;
    if (typeof payload === "string") payload = JSON.parse(payload);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return res.status(400).json({ success: false, message: "Invalid email payload." });
    }

    const isQuickInquiry = payload["Inquiry Type"] === "Quick Inquiry"
      || Object.prototype.hasOwnProperty.call(payload, "Do You Have a Promo Code");
    if (isQuickInquiry) {
      const promoChoice = String(payload["Do You Have a Promo Code"] || "").trim().toLowerCase();
      if (promoChoice !== "yes" && promoChoice !== "no") {
        return res.status(400).json({ success: false, message: "Select YES or NO for the promo code question." });
      }

      const promo = promoChoice === "yes" ? validatePromoCode(payload["Promo Code"]) : null;
      if (promoChoice === "yes" && !promo.valid) {
        return res.status(400).json({ success: false, message: promo.message });
      }

      if (promo) {
        payload["Promo Code"] = promo.code;
        payload["Promo Code Employee"] = promo.employee;
        payload["Promo Code Status"] = "VALID";
        payload["Consultancy Fee Discount"] = `${promo.discountPercent}%`;
        payload["Discount Amount"] = `₹${promo.discountAmount}`;
        payload["Final Consultancy Fee"] = `₹${promo.finalConsultancyFee}`;
        if (!["Paid", "Unpaid", "Waived by Promo Code"].includes(payload["Payment Status"])) {
          return res.status(400).json({ success: false, message: "Select a valid payment status." });
        }
      } else {
        payload["Promo Code"] = "Not provided";
        payload["Promo Code Employee"] = "Not applicable";
        payload["Promo Code Status"] = "NOT APPLIED";
        payload["Consultancy Fee Discount"] = "0%";
        payload["Discount Amount"] = "₹0";
        payload["Final Consultancy Fee"] = `₹${CONSULTANCY_FEE}`;
        if (payload["Payment Status"] !== "Paid") {
          return res.status(400).json({ success: false, message: "Payment must be marked Paid when no promo code is applied." });
        }
      }
    }

    // Recipient is fixed server-side; clients cannot redirect submissions elsewhere.
    // Append a unique identifier to help each inquiry arrive as a separate email.
    const rawSubject = String(payload._subject || "Website Inquiry")
      .replace(/[\\r\\n]+/g, " ").slice(0, 140);
    const inquiryId = `${Date.now()}-${require("crypto").randomUUID().slice(0, 8).toUpperCase()}`;
    payload._subject = `${rawSubject} | Inquiry ID ${inquiryId}`;
    payload._captcha = "false";
    payload._template = "table";

    const upstream = await fetch("https://formsubmit.co/ajax/official.infinityloanservices@gmail.com", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const raw = await upstream.text();
    let result;
    try { result = JSON.parse(raw); }
    catch { result = { message: raw || "FormSubmit returned an unreadable response." }; }

    const accepted = upstream.ok && result && (result.success === true || result.success === "true");
    if (!accepted) {
      return res.status(502).json({
        success: false,
        message: result.message || `FormSubmit returned HTTP ${upstream.status}.`
      });
    }

    return res.status(200).json({ success: true, message: "SubmitForm.co accepted the email request." });
  } catch (error) {
    console.error("FormSubmit proxy error:", error);
    return res.status(502).json({ success: false, message: "Could not reach FormSubmit. Please try again." });
  }
};
