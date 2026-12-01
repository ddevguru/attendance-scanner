import crypto from "crypto";
import bcrypt from "bcryptjs";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function hashDeviceId(
  rawDeviceId: string | null | undefined,
  salt = ""
): string | null {
  if (!rawDeviceId) return null;
  return crypto
    .createHash("sha256")
    .update(`${salt}:${rawDeviceId}`)
    .digest("hex");
}

