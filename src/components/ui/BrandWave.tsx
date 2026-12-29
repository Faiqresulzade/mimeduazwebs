/**
 * Posterlərdəki dalğa: `bg-brand-wave` fonlu blokun yuxarı kənarı. Ağ hissə fonu örtür ki,
 * keçidli rəng dalğanın içində də kəsilmədən davam etsin; açıq mavi zolaq posterdəki işıqdır.
 * Blokda `relative` və yuxarıdan ən azı 46px boşluq olmalıdır.
 */
export function BrandWave() {
  return (
    <svg aria-hidden viewBox="0 0 400 60" preserveAspectRatio="none" className="absolute -top-px left-0 h-[60px] w-full">
      <path d="M0 22C90 -8 170 6 250 26S360 44 400 18V32C350 60 300 50 240 36S90 8 0 40Z" fill="#7cc4dc" opacity=".22" />
      <path d="M0 0H400V18C360 44 330 46 250 26S90 -8 0 22Z" className="fill-brand-surface" />
      <path
        d="M0 22C90 -8 170 6 250 26S360 44 400 18"
        fill="none"
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        className="stroke-brand-gold"
      />
    </svg>
  );
}
