export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Strips PostgREST filter syntax characters from search strings before using .ilike / .or
 */
export function sanitizeSearchTerm(input: string): string {
  return input
    .trim()
    .replace(/[%_,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export function sanitizeFileName(name: string): string {
  const trimmed = name.trim();
  const safe = trimmed.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_');
  return safe || 'document';
}

export function validatePositiveAmount(raw: string): { valid: boolean; value: number; error?: string } {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) {
    return { valid: false, value: 0, error: 'Please enter an amount.' };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) {
    return { valid: false, value: 0, error: 'Amount must be greater than ₱0.00.' };
  }
  if (num > 999999999.99) {
    return { valid: false, value: 0, error: 'Amount is larger than the maximum supported value.' };
  }
  return { valid: true, value: Math.round(num * 100) / 100 };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
