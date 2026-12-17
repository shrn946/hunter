// WhatsApp offers no way to ask whether a number is registered. The page opens the number in your
// own WhatsApp to look, and keeps your answer in a "wa:<number>" setting.
export const WA = "wa:";

/** Country codes guessed from the address or website, for numbers written without one. */
const HINTS: [RegExp, string][] = [
  [/\.au\b|australia|\b(vic|nsw|qld|tas|act)\b|melbourne|sydney|brisbane|perth|adelaide/i, "61"],
  [/\.uk\b|united kingdom|england|scotland|wales|london/i, "44"],
  [/\.ie\b|ireland|dublin/i, "353"],
  [/\.ca\b|canada|toronto|vancouver|\busa\b|united states/i, "1"],
];

/** The first number in the field, as country code and digits, or "" when the country cannot be told. */
export function whatsappNumber(phone: string, hints: string) {
  const first = phone.split(/[,;/|]| or /i)[0].trim();
  let digits = first.replace(/\(0\)/g, "").replace(/\D/g, "");
  let full = "";
  if (first.startsWith("+")) full = digits;
  else if (digits.startsWith("00")) full = digits.slice(2);
  else {
    const code = HINTS.find(([pattern]) => pattern.test(hints))?.[1];
    if (code && code !== "1" && digits.startsWith(code) && digits.length >= 11) full = digits;
    else if (digits.startsWith("0")) {
      // Ten digits beginning 02, 03, 04, 07 or 08 is how Australian numbers are written.
      const country = code && code !== "1" ? code : /^0[23478]\d{8}$/.test(digits) ? "61" : "";
      full = country ? country + digits.slice(1) : "";
    } else if (/^[2-9]\d{9}$/.test(digits) && (!code || code === "1")) full = "1" + digits;
    else if (code === "1" && /^1[2-9]\d{9}$/.test(digits)) full = digits;
  }
  return full.length >= 8 && full.length <= 15 ? full : "";
}

/** Australian and British numbers say whether they are mobiles; a landline is rarely on WhatsApp. */
export const isLandline = (number: string) => /^61[2378]|^44[12]|^353[1-7]/.test(number);
