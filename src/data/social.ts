import { SELLER_PHONE_HREF } from './legal';

export const INSTAGRAM_HANDLE = 'mimedu.az';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

/** Hazır mətnli WhatsApp söhbəti; nömrə "+994…" formatındadır. */
export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/${phone.replace('+', '')}?text=${encodeURIComponent(text)}`;

const WHATSAPP_TEXT = 'Salam! mimedu.az saytından yazıram. ';
export const WHATSAPP_URL = whatsappLink(SELLER_PHONE_HREF, WHATSAPP_TEXT);
