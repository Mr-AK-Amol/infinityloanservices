const BASE_CONSULTANCY_FEE = 2999;
const AAMIN_CONSULTANCY_FEE = 2999;
const APPLICATION_PLAN_FEES = Object.freeze({ free: 0, professional: 2999, premium: 5999, elite: 14999 });
const PROMO_EMPLOYEES = Object.freeze({
  AM: "AAMIN KHAN",
  KM: "KAUSHAL MARATHE",
  MH: "MUBARAK HUSSAIN"
});
const EMPLOYEE_PROMO_PREFIX = Object.freeze({
  "AAMIN KHAN": "AM",
  "KAUSHAL MARATHE": "KM",
  "MUBARAK HUSSAIN": "MH"
});
const STATE_EMPLOYEE_MAP = Object.freeze({
  "Andhra Pradesh":"AMOL KINIKAR", "Arunachal Pradesh":"MUBARAK HUSSAIN",
  "Assam":"KAUSHAL MARATHE", "Bihar":"KAUSHAL MARATHE", "Chhattisgarh":"KAUSHAL MARATHE",
  "Goa":"KAUSHAL MARATHE", "Gujarat":"AMOL KINIKAR", "Haryana":"AMOL KINIKAR",
  "Himachal Pradesh":"MUBARAK HUSSAIN", "Jharkhand":"KAUSHAL MARATHE",
  "Karnataka":"AMOL KINIKAR", "Kerala":"AMOL KINIKAR", "Madhya Pradesh":"KAUSHAL MARATHE",
  "Maharashtra":"AMOL KINIKAR", "Manipur":"MUBARAK HUSSAIN", "Meghalaya":"MUBARAK HUSSAIN",
  "Mizoram":"MUBARAK HUSSAIN", "Nagaland":"MUBARAK HUSSAIN", "Odisha":"KAUSHAL MARATHE",
  "Punjab":"KAUSHAL MARATHE", "Rajasthan":"KAUSHAL MARATHE", "Sikkim":"MUBARAK HUSSAIN",
  "Tamil Nadu":"AMOL KINIKAR", "Telangana":"AMOL KINIKAR", "Tripura":"MUBARAK HUSSAIN",
  "Uttar Pradesh":"AMOL KINIKAR", "Uttarakhand":"KAUSHAL MARATHE", "West Bengal":"AMOL KINIKAR",
  "Andaman and Nicobar Islands":"MUBARAK HUSSAIN", "Chandigarh":"AMOL KINIKAR",
  "Dadra and Nagar Haveli and Daman and Diu":"KAUSHAL MARATHE",
  "Delhi (National Capital Territory)":"AMOL KINIKAR", "Jammu and Kashmir":"MUBARAK HUSSAIN",
  "Ladakh":"MUBARAK HUSSAIN", "Lakshadweep":"MUBARAK HUSSAIN", "Puducherry":"KAUSHAL MARATHE"
});
function currentIndiaDateCode(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone:"Asia/Kolkata", day:"2-digit", month:"2-digit", year:"numeric" }).formatToParts(now);
  const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${date.day}${date.month}${date.year}`;
}
function currentIndiaDateCodes(now = new Date()) {
  const padded = currentIndiaDateCode(now);
  const day = Number(padded.slice(0, 2));
  return [padded, `${day}${padded.slice(2)}`];
}
function roundRupees(value) { return Math.round((Number(value) || 0) + 1e-9); }
function getAssignedEmployee(state) {
  const normalized = String(state || "").trim();
  const aliases = {
    "Delhi": "Delhi (National Capital Territory)", "NCT of Delhi": "Delhi (National Capital Territory)",
    "National Capital Territory of Delhi": "Delhi (National Capital Territory)", "Orissa": "Odisha",
    "Pondicherry": "Puducherry", "Uttaranchal": "Uttarakhand",
    "Dadra and Nagar Haveli": "Dadra and Nagar Haveli and Daman and Diu",
    "Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu",
    "Jammu & Kashmir": "Jammu and Kashmir"
  };
  const canonical = Object.keys(STATE_EMPLOYEE_MAP).find(key => key.toLowerCase() === normalized.toLowerCase());
  const alias = Object.keys(aliases).find(key => key.toLowerCase() === normalized.toLowerCase());
  return STATE_EMPLOYEE_MAP[canonical] || STATE_EMPLOYEE_MAP[aliases[alias]] || "Not assigned";
}
function getConsultancyFee(mode = "No", applicationPlan = "professional") {
  const plan = String(applicationPlan || "professional").trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(APPLICATION_PLAN_FEES, plan)) return APPLICATION_PLAN_FEES[plan];
  return BASE_CONSULTANCY_FEE;
}
function validatePromoCode(value, now = new Date(), baseFee = null, promoMode = "") {
  const normalizedMode = String(promoMode || "").trim().toLowerCase();
  const effectiveBaseFee = baseFee == null ? getConsultancyFee(normalizedMode || "yes") : baseFee;
  const code = String(value || "").trim().toUpperCase();
  const employeeMatch = code.match(/^(AM|KM|MH)(100|70|50|30|0)(\d{7,8})$/);
  const publicMatch = code.match(/^ILS(\d{8})30$/);
  const prefix = publicMatch ? "ILS" : employeeMatch?.[1] || "";
  const discountPercent = publicMatch ? 30 : employeeMatch ? Number(employeeMatch[2]) : 0;
  const employee = PROMO_EMPLOYEES[prefix] || "";
  const allowedPrefixes = normalizedMode === "yes"
    ? ["AM", "KM", "MH"]
    : normalizedMode === "aamin khan"
      ? ["AM"]
      : [];
  const publicPromoValid = !!publicMatch && normalizedMode === "yes" && publicMatch[1] === currentIndiaDateCode(now);
  const employeePromoValid = !!employeeMatch && !!employee && currentIndiaDateCodes(now).includes(employeeMatch[3])
    && (!normalizedMode || allowedPrefixes.includes(prefix));
  const valid = publicPromoValid || employeePromoValid;
  const verifiedEmployee = publicPromoValid ? "INFINITY LOAN SERVICES" : employee;
  const fee = Math.max(0, Number(effectiveBaseFee) || BASE_CONSULTANCY_FEE);
  const discountAmount = valid ? Number((fee * discountPercent / 100).toFixed(2)) : 0;
  const finalConsultancyFee = valid ? Math.max(0, roundRupees(fee - discountAmount)) : fee;
  return {
    valid, code, employee: valid ? verifiedEmployee : "", prefix,
    discountPercent: valid ? discountPercent : 0,
    baseConsultancyFee: fee, discountAmount, finalConsultancyFee,
    paymentWaived: valid && finalConsultancyFee === 0
  };
}
module.exports = {
  BASE_CONSULTANCY_FEE, AAMIN_CONSULTANCY_FEE, APPLICATION_PLAN_FEES, CONSULTANCY_FEE: BASE_CONSULTANCY_FEE,
  PROMO_EMPLOYEES, EMPLOYEE_PROMO_PREFIX, STATE_EMPLOYEE_MAP,
  currentIndiaDateCode, currentIndiaDateCodes, getConsultancyFee, getAssignedEmployee, validatePromoCode
};
