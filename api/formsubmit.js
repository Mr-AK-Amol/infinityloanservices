// Server-side validation and authoritative field enrichment for Quick Inquiry.
const {
  getConsultancyFee,
  getAssignedEmployee,
  validatePromoCode
} = require("../lib/promo");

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
      return res.status(400).json({ success: false, message: "Invalid inquiry payload." });
    }

    const safePayload = { ...payload };
    const isQuickInquiry = safePayload["Inquiry Type"] === "Quick Inquiry"
      || Object.prototype.hasOwnProperty.call(safePayload, "Do You Have a Promo Code");

    if (isQuickInquiry) {
      const promoChoice = String(safePayload["Do You Have a Promo Code"] || "").trim().toLowerCase();
      if (!["yes", "no", "aamin khan"].includes(promoChoice)) {
        return res.status(400).json({ success: false, message: "Select YES or NO for promo verification." });
      }

      const applicationPlan = String(safePayload["Application Plan"] || "professional")
        .trim().toLowerCase().split(/\s+/)[0];
      const baseFee = getConsultancyFee(promoChoice, applicationPlan);
      let promo = null;
      if (promoChoice !== "no") {
        promo = validatePromoCode(safePayload["Promo Code"], new Date(), baseFee, promoChoice);
        if (!promo.valid) {
          return res.status(400).json({ success: false, valid: false, message: "This promo code is invalid or expired. Please verify today's code." });
        }
      }

      const finalFee = promo ? promo.finalConsultancyFee : baseFee;
      const paymentStatus = String(safePayload["Payment Status"] || "").trim();
      if (finalFee === 0) {
        if (paymentStatus !== "Waived by Promo Code") {
          return res.status(400).json({ success: false, message: "A 100% discount must be marked as Waived by Promo Code." });
        }
      } else if (paymentStatus !== "Paid") {
        return res.status(400).json({ success: false, message: "Payment must be marked Paid after completing the consultancy fee payment." });
      }

      const state = String(safePayload.State || "").trim();
      const assignedEmployee = getAssignedEmployee(state);
      safePayload["Assigned Loan Expert (State-wise)"] = assignedEmployee;
      safePayload["Consultancy Fee Base Amount"] = `₹${baseFee.toLocaleString("en-IN")}`;
      safePayload["Promo Code"] = promo ? promo.code : "Not provided";
      safePayload["Promo Code Employee"] = promo ? promo.employee : "Not applicable";
      safePayload["Promo Code Status"] = promo ? "VALID" : "NOT APPLIED";
      safePayload["Consultancy Fee Discount"] = `${promo ? promo.discountPercent : 0}%`;
      safePayload["Discount Amount"] = `₹${promo ? promo.discountAmount : 0}`;
      safePayload["Final Consultancy Fee"] = `₹${finalFee.toLocaleString("en-IN")}`;
      safePayload["Payment Verification Status"] = finalFee === 0
        ? "Not required - consultancy fee waived by promo code"
        : "Pending manual verification";
      if (!safePayload["Application ID"]) {
        return res.status(400).json({ success: false, message: "Application ID is missing. Please refresh the page and submit again." });
      }
      const employmentType = String(safePayload["Employment Type"] || "").trim();
      if (!["Salaried", "Self-Employed", "Business Owner", "Other"].includes(employmentType)) {
        return res.status(400).json({ success: false, message: "Please select a valid employment type." });
      }
      const employmentNameField = employmentType === "Salaried" ? "Company Name" : "Business / Firm Name";
      const requiredFields = [
        "Full Name", "City / District", "Residential PIN Code",
        "Residential Address", "Loan Type", "Required Loan Amount (₹)",
        "Employment Type", employmentNameField
      ];
      const missingField = requiredFields.find(field => !String(safePayload[field] || "").trim());
      if (missingField) {
        return res.status(400).json({ success: false, message: `Please complete the required field: ${missingField}.` });
      }
      if (!/^[1-9]\d{5}$/.test(String(safePayload["Residential PIN Code"] || ""))) {
        return res.status(400).json({ success: false, message: "Enter a valid 6-digit residential PIN code." });
      }
      if (safePayload["Terms & Conditions Consent"] !== "Agreed") {
        return res.status(400).json({ success: false, message: "Please accept the Terms & Conditions before submitting." });
      }
      if (!/^[6-9]\d{9}$/.test(String(safePayload["Primary Mobile Number"] || ""))) {
        return res.status(400).json({ success: false, message: "Enter a valid 10-digit mobile number." });
      }
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(String(safePayload["PAN No."] || ""))) {
        return res.status(400).json({ success: false, message: "Enter a valid PAN number." });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(safePayload["Email ID"] || ""))) {
        return res.status(400).json({ success: false, message: "Enter a valid email address." });
      }
      if (!state || assignedEmployee === "Not assigned") {
        return res.status(400).json({ success: false, message: "Please select a valid State / UT so that your loan expert can be assigned." });
      }
    }

    const rawSubject = String(safePayload._subject || "Website Inquiry")
      .replace(/[\r\n]+/g, " ").slice(0, 140);
    const inquiryId = `${Date.now()}-${require("crypto").randomUUID().slice(0, 8).toUpperCase()}`;
    safePayload._subject = `${rawSubject} | Inquiry ID ${inquiryId}`;
    safePayload._captcha = "false";
    safePayload._template = "table";

    return res.status(200).json({ success: true, payload: safePayload });
  } catch (error) {
    console.error("Inquiry validation error:", error);
    return res.status(400).json({ success: false, message: "Could not validate this inquiry. Please check the fields and try again." });
  }
};
