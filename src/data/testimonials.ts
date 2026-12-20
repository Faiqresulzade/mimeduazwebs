export interface Testimonial {
  text: string;
  author: string;
  note: string;
}

/**
 * Təlim iştirakçılarının real rəyləri (Instagram və WhatsApp, iyul–sentyabr 2026).
 * Yalnız orfoqrafiya düzəldilib, buraxılan yer "…" ilə göstərilib, saytın köhnə adı
 * (mim.edu.az) indiki adla əvəz olunub. Tam ad yalnız müəllimin razılığı ilə yazılır.
 */
export const testimonials: Testimonial[] = [
  {
    text: 'Gözəl bir təlimi uğurla bitirdik. Süni intellekt və Google alətlərindən daha səmərəli və keyfiyyətli istifadəni öyrətdiyinə görə Vəfa Kərimliyə və mimedu.az komandasına təşəkkür edirəm.',
    author: 'Turan A.',
    note: 'Kimya müəllimi · sentyabr 2026',
  },
  {
    text: '2 günün dərsini yenidən izlədim və dediklərinizə əsasən NotebookLM ilə test, ümumi məlumat xarakterli şəkillər hazırladım. … Sizin öyrətdikləriniz sayəsində sadəcə bir neçə dəqiqə ərzində hətta düşündüyümdən daha gözəllərini hazırlamaq mümkündür.',
    author: 'Təlim iştirakçısı',
    note: 'Müəllim · iyul 2026',
  },
  {
    text: 'Maraqlı təlimlərdən öyrəndiklərim üçün Vəfa müəlliməyə sonsuz təşəkkür edirəm. Öz biliklərini bizimlə sevə-sevə paylaşır, bölüşür.',
    author: 'Təlim iştirakçısı',
    note: 'Müəllim · avqust 2026',
  },
];
