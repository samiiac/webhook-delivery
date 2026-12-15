import crypto from "crypto";

export function createHmacSignature(
  payload: Record<string, unknown>,
  secret: string,
  timestamp:number
) {
  const stringified = JSON.stringify(payload);
  const signature = crypto.createHmac("sha256", secret)
    .update(`${timestamp}.${stringified}`)
    .digest("hex");
 return signature;
}

export function createWebHookSecret(): string{
  return `whsec_${crypto.randomBytes(24).toString('hex')}`
}
