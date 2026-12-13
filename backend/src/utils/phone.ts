/**
 * Normalize phone numbers so "+91 98765-43210", "09876543210", and "9876543210"
 * all resolve to the same canonical 10-digit (or full digits if <10) key.
 */
export function normalizePhone(raw: string): string {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
}

