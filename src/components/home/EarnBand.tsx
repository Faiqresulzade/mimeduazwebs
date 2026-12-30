import { Link } from 'react-router-dom';
import { buttonClasses } from '../ui/buttonStyles';
import { Icon } from '../ui/Icon';

/** Müəllimin öz materialından qazana bilməsi — bir cümlə. Ödəniş açılanda «Satış tezliklə açılır» silinməlidir. */
export function EarnBand() {
  return (
    <section className="shell py-4 lg:py-8">
      <div className="flex flex-col gap-4 rounded-3xl bg-brand-wave p-5 sm:flex-row sm:items-center sm:justify-between lg:p-9">
        <div>
          <h2 className="font-heading text-xl font-bold leading-snug text-white lg:text-2xl">
            Hazırladığın dərs materialını paylaş, <span className="text-brand-yellow">hər satışdan gəlir qazan.</span>
          </h2>
          <p className="mt-1.5 text-sm text-white/90">Satış tezliklə açılır</p>
        </div>
        <Link to="/panel/yukle" data-keep-clear="" className={buttonClasses('primary', 'md', false, 'shrink-0 [text-shadow:none]')}>
          <Icon name="upload" size={20} />
          Material yüklə
        </Link>
      </div>
    </section>
  );
}
