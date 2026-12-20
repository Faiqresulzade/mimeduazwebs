import { SELLER_PHONE_HREF } from './legal';

export const INSTAGRAM_HANDLE = 'mimedu.az';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

const WHATSAPP_TEXT = 'Salam! mimedu.az saytından yazıram. ';
export const WHATSAPP_URL = `https://wa.me/${SELLER_PHONE_HREF.replace('+', '')}?text=${encodeURIComponent(WHATSAPP_TEXT)}`;
