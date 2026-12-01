/**
 * Detects a bank card number (13–19 digits, spaces/dots/dashes allowed
 * between digits, valid Luhn checksum) anywhere in a text.
 *
 * The business never stores card data: card payments are taken on the
 * agency terminal. The database refuses such text too
 * (private.contains_card_number); this copy gives an immediate, friendly
 * message in the form.
 */
export function containsCardNumber(text: string | null | undefined): boolean {
  if (!text) return false;
  const compact = text.replace(/(?<=\d)[ .-](?=\d)/g, "");
  for (const match of compact.matchAll(/(?<!\d)\d{13,19}(?!\d)/g)) {
    if (luhn(match[0])) return true;
  }
  return false;
}

function luhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    double = !double;
  }
  return sum % 10 === 0;
}
