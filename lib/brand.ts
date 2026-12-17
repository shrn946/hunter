import { brandFrom, signatureFrom } from "./brand-data";
import { db } from "./db";

export { SIGNATURE_KEY, type Signature } from "./brand-data";
export const loadSignature = () => signatureFrom(db);
export const loadBrand = () => brandFrom(db);
