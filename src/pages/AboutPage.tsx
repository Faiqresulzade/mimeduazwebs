import { Link } from 'react-router-dom';
import { aboutSteps } from '../data/static';
import { Testimonials } from '../components/home/Testimonials';
import { InstagramBand } from '../components/home/InstagramBand';
import { Button } from '../components/ui/Button';
import { SellerDetails } from '../components/legal/LegalLayout';
import { CardBrands } from '../components/legal/CardBrands';
import { BRAND_FULL_NAME, CARD_ACCEPTANCE_NOTE, MERCHANT_NAME, SUPPORT_HOURS } from '../data/legal';

export default function AboutPage() {
  return (
    <div className="page">
      {/* Loqonun fonu ağdır — ağ kartın içində kənarları görünmür. */}
      <header className="overflow-hidden rounded-3xl border border-brand-goldBorder bg-white">
        <img
          src="/logo.png"
          alt={`${BRAND_FULL_NAME} — Təlimlər, Seminarlar, Sınaqlar`}
          width={640}
          height={594}
          className="mx-auto h-auto w-56 pt-5 lg:w-64 lg:pt-8"
        />
        <div className="relative mt-16 bg-brand-blue px-5 pb-7 pt-2 text-center lg:px-12 lg:pb-10">
          <svg
            aria-hidden
            viewBox="0 0 400 46"
            preserveAspectRatio="none"
            className="absolute bottom-[calc(100%-1px)] left-0 h-[46px] w-full"
          >
            <path d="M0 22C90 -8 170 6 250 26S360 44 400 18V46H0Z" className="fill-brand-blue" />
            <path d="M0 22C90 -8 170 6 250 26S360 44 400 18" fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" className="stroke-brand-gold" />
          </svg>
          <h1 className="hidden font-heading text-3xl font-bold !text-white lg:block">Haqqımızda</h1>
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-white/90 lg:mt-3">
            <strong className="text-brand-goldLight">{MERCHANT_NAME}</strong> —{' '}
            <strong className="text-white">{BRAND_FULL_NAME}</strong> (MİM) platformasıdır.
            Müəllimlər üçün təlimlər, seminarlar, sınaqlar və resurs bankı bir yerdədir:
            müəllim öyrəndiyini materiala, materialı isə gəlirə çevirir.
          </p>
        </div>
      </header>

      <section className="mt-10">
        <h2 className="font-heading text-xl font-bold text-brand-navy">
          5 addım, bir dövrə
        </h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {aboutSteps.map((step) => (
            <li key={step.number} className="card flex gap-4 !border-brand-goldBorder">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-blue font-heading text-lg font-bold text-brand-goldLight">
                {step.number}
              </span>
              <div>
                <h3 className="font-heading text-lg font-semibold text-brand-navy">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-brand-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Testimonials className="mt-12" />
      <InstagramBand className="mt-8" />

      <section id="odenis" className="card mt-12 scroll-mt-24">
        <h2 className="font-heading text-xl font-bold text-brand-navy">Ödənişi kim edir?</h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-brand-ink">
          <p>
            Ödənişi saytda qeydiyyatdan keçmiş <strong>istifadəçi özü</strong> — müəllim və ya
            müəllimliyə hazırlaşan tələbə — yalnız özü üçün seçdiyi məhsula görə edir:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Təlimlər</strong> — video və canlı təlimə qoşulmaq (sertifikatla);
            </li>
            <li>
              <strong>Resurs Bankı</strong> — ödənişli dərs materialını əldə etmək;
            </li>
            <li>
              <strong>Müəllim qovluqları</strong> — ixtisası yoxlanılmış müəllim üçün hazır materiallara müddətli giriş;
            </li>
            <li>
              <strong>Sınaqlar</strong> — ödənişli onlayn sınaqda iştirak etmək.
            </li>
          </ul>
          <p>
            Qeydiyyat, pulsuz materiallar və platformaya qoşulmaq <strong>ödənişsizdir</strong> —
            məcburi abunə haqqı və avtomatik ödəniş yoxdur. Qiymət hər məhsulun səhifəsində manatla (AZN) göstərilir və
            ödəniş səbətdən bank kartı ilə, AzeriCard-ın təhlükəsiz səhifəsində edilir.
          </p>
          <p className="rounded-xl bg-brand-chipBg p-3 font-medium text-brand-navy">
            {CARD_ACCEPTANCE_NOTE}
          </p>
          <CardBrands />
        </div>
      </section>

      <section id="muellif" className="card mt-8 scroll-mt-24">
        <h2 className="font-heading text-xl font-bold text-brand-navy">
          Komissiya şərtləri
        </h2>
        <p className="text-sm leading-relaxed text-brand-ink lg:mt-3">
          Ödənişli materialın satışından əldə olunan məbləğin <strong>80%-i müəllifə</strong>{' '}
          hesablanır, <strong>20%-i platforma komissiyasıdır</strong>. Aylıq abunə haqqı və
          yükləmə haqqı yoxdur — yalnız real satışdan komissiya tutulur. Müəllifin payından qanunla
          nəzərdə tutulan vergi və sosial ayırmalar tutulur, qalan məbləğ hesabına köçürülür.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-free-bg p-4">
            <p className="font-heading text-2xl font-bold text-free-text">80%</p>
            <p className="mt-1 text-[13px] text-free-text">Müəllifin payı (vergidən əvvəl)</p>
          </div>
          <div className="rounded-xl bg-online-bg p-4">
            <p className="font-heading text-2xl font-bold text-online-text">20%</p>
            <p className="mt-1 text-[13px] text-online-text">Platforma komissiyası</p>
          </div>
          <div className="rounded-xl bg-brand-chipBg p-4">
            <p className="font-heading text-2xl font-bold text-brand-navy">0 ₼</p>
            <p className="mt-1 text-[13px] text-brand-muted">Müəllifə aylıq haqq</p>
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-brand-borderLight p-4">
          <h3 className="font-heading text-sm font-semibold text-brand-navy">Nümunə: 5 ₼-lıq satış</h3>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-brand-ink">Alıcının kartla ödədiyi məbləğ</dt>
              <dd className="shrink-0 font-semibold text-brand-navy">5 ₼</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-brand-ink">
                Müəllifə hesablanan haqq (80%) — vergi və sosial ayırmalar bundan tutulur, qalanı müəllifin
                bank hesabına köçürülür
              </dt>
              <dd className="shrink-0 font-semibold text-brand-navy">4 ₼</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-brand-ink">
                Platformanın komissiyası (20%) — satıcının gəliridir, vergisini satıcı ödəyir
              </dt>
              <dd className="shrink-0 font-semibold text-brand-navy">1 ₼</dd>
            </div>
          </dl>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-brand-muted">
          Yüklənən hər material moderasiya növbəsinə düşür. Fənn üzrə moderator 48 saat
          içində təsdiqləyir və ya səbəbini yazaraq geri qaytarır.
        </p>

        <Link to="/giris?mode=register" className="mt-6 inline-block">
          <Button>Müəllif hesabı aç</Button>
        </Link>
      </section>

      <section id="rekvizitler" className="card mt-8 scroll-mt-24">
        <h2 className="font-heading text-xl font-bold text-brand-navy">Rekvizitlər və əlaqə</h2>
        <p className="mb-4 mt-2 text-sm leading-relaxed text-brand-muted">
          Müraciətlər: {SUPPORT_HOURS}.
        </p>
        <SellerDetails />
      </section>
    </div>
  );
}
