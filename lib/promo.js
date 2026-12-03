const employees = {
  MH: "MUBARAK HUSSAIN",
  KM: "KAUSHAL MARATHE"
};
const CONSULTANCY_FEE = 650;

function getTodayPromoDate(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  }).formatToParts(now).map(part => [part.type, part.value]));
  return `${parts.day}${parts.month}${parts.year}`;
}

function validatePromoCode(value, now = new Date()) {
  const code = String(value || "").trim().toUpperCase();
  const match = /^(MH|KM)(\d{2})(\d{2})(\d{4})$/.exec(code);
  if (!match) {
    return { valid: false, message: "Enter a code in the format MHDDMMYYYY or KMDDMMYYYY." };
  }

  const [, prefix, day, month, year] = match;
  const parsedDate = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    parsedDate.getUTCFullYear() !== Number(year)
    || parsedDate.getUTCMonth() !== Number(month) - 1
    || parsedDate.getUTCDate() !== Number(day)
    || code.slice(2) !== getTodayPromoDate(now)
  ) {
    return { valid: false, message: "This promo code is invalid or expired." };
  }

  return {
    valid: true,
    code,
    employee: employees[prefix],
    discountPercent: 100,
    discountAmount: CONSULTANCY_FEE,
    finalConsultancyFee: 0
  };
}

module.exports = { CONSULTANCY_FEE, validatePromoCode };
