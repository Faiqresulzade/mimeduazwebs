import type { IconName } from '../components/ui/Icon';
import { SELLER_PHONE_HREF } from './legal';

export const INSTAGRAM_HANDLE = 'mimedu.az';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

/** Hazır mətnli WhatsApp söhbəti; nömrə "+994…" formatındadır. */
export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/${phone.replace('+', '')}?text=${encodeURIComponent(text)}`;

const WHATSAPP_TEXT = 'Salam! mimedu.az saytından yazıram. ';
export const WHATSAPP_URL = whatsappLink(SELLER_PHONE_HREF, WHATSAPP_TEXT);

/** Ünvanı bilinməyən səhifə null qalır və saytda görünmür. */
const YOUTUBE_URL: string | null = 'https://www.youtube.com/channel/UCvGbj0lpeSzQa-_9ghUeX_g';
const FACEBOOK_URL: string | null = 'https://www.facebook.com/vefa.kerimli.56';

const ALL_SOCIAL: { name: string; icon: IconName; url: string | null }[] = [
  { name: 'Instagram', icon: 'instagram', url: INSTAGRAM_URL },
  { name: 'YouTube', icon: 'youtube', url: YOUTUBE_URL },
  { name: 'Facebook', icon: 'facebook', url: FACEBOOK_URL },
  { name: 'WhatsApp', icon: 'whatsapp', url: WHATSAPP_URL },
];

export const SOCIAL_LINKS = ALL_SOCIAL.flatMap((item) => (item.url ? [{ ...item, url: item.url }] : []));

/** Android tətbiqi. */
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=az.mimedu.app';
