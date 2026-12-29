import { useState } from 'react';
import { exactRegion, findRegions, type Region } from '../../lib/regions';
import type { Shipping } from '../../types';
import { Input } from '../ui/Input';
import { Textarea } from '../ui/Textarea';

/** Kitabın göndəriləcəyi ünvan. Bölgə yazılanda mərkəzi poçtun indeksi özü dolur. */
interface Props {
  value: Shipping;
  onChange: (value: Shipping) => void;
  /** Şagird hesabı: bağlamanı böyük götürür, onun adı və nömrəsi istənilir. */
  forPupil?: boolean;
}

export function ShippingForm({ value, onChange, forPupil }: Props) {
  const [open, setOpen] = useState(false);
  const matches = open ? findRegions(value.region) : [];
  const region = exactRegion(value.region);

  const set = (patch: Partial<Shipping>) => onChange({ ...value, ...patch });

  function pick(next: Region) {
    set({ region: next.name, postalCode: next.postalCode ?? '' });
    setOpen(false);
  }

  function typeRegion(text: string) {
    // Əvvəlki bölgənin indeksi yeni bölgədə qalmasın.
    const wasAuto = region?.postalCode && region.postalCode === value.postalCode;
    const next = exactRegion(text);
    set({ region: text, postalCode: next?.postalCode ?? (wasAuto ? '' : value.postalCode) });
    setOpen(true);
  }

  return (
    <section className="card space-y-4">
      <div>
        <h2 className="font-heading text-lg font-bold text-brand-navy">Çatdırılma ünvanı</h2>
        <p className="mt-1 text-[13px] text-brand-muted">
          Kitab bu ünvana poçtla göndəriləcək.{forPupil && ' Valideyninizin adını və nömrəsini yazın.'}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          name="ship-name"
          label={forPupil ? 'Valideynin adı və soyadı' : 'Ad və soyad'}
          autoComplete="name"
          maxLength={150}
          value={value.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <Input
          name="ship-phone"
          type="tel"
          inputMode="tel"
          label={forPupil ? 'Valideynin nömrəsi' : 'Əlaqə nömrəsi'}
          autoComplete="tel"
          maxLength={25}
          placeholder="050 123 45 67"
          value={value.phone}
          onChange={(e) => set({ phone: e.target.value })}
        />
        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
          }}
        >
          <Input
            name="ship-region"
            label="Şəhər və ya rayon"
            autoComplete="off"
            maxLength={100}
            placeholder="Yazmağa başlayın: Şəki"
            value={value.region}
            onFocus={() => setOpen(true)}
            onChange={(e) => typeRegion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'Enter' && matches[0]) {
                e.preventDefault();
                pick(matches[0]);
              }
            }}
          />
          {matches.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border border-brand-border bg-white py-1 shadow-card">
              {matches.map((item) => (
                <li key={item.name}>
                  <button
                    type="button"
                    onClick={() => pick(item)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 text-left text-sm text-brand-ink hover:bg-brand-hoverBg"
                  >
                    {item.name}
                    <span className="text-[13px] text-brand-muted">{item.postalCode}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Input
          name="ship-code"
          label="Poçt indeksi"
          autoComplete="postal-code"
          maxLength={7}
          placeholder="AZ0000"
          value={value.postalCode}
          onChange={(e) => set({ postalCode: e.target.value })}
          hint={
            region?.postalCode && region.postalCode === value.postalCode
              ? 'Rayon mərkəzinin indeksidir. Kənd poçtunun indeksi fərqlidirsə, dəyişin.'
              : 'Bilmirsinizsə, boş saxlayın.'
          }
        />
      </div>
      <Textarea
        name="ship-address"
        label="Ünvan"
        rows={2}
        maxLength={300}
        placeholder="Kənd və ya qəsəbə, küçə, ev, mənzil, ən yaxın poçt şöbəsi"
        value={value.address}
        onChange={(e) => set({ address: e.target.value })}
      />
    </section>
  );
}
