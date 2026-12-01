/** WhatsApp share link without a recipient: the user picks the contact. */
export function whatsappShareLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
