export function getWhatsAppShareUrl(
  invitationUrl: string,
  message: string,
): string {
  const text = `${message}\n${invitationUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
