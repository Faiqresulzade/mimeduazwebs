import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ksqApi } from '../../../../api';
import { SELLER_PHONE, SELLER_PHONE_HREF, SUPPORT_EMAIL } from '../../../../data/legal';
import type { AiFeatureKey, AiFeatureQuota, AiQuota } from '../../../../types';

/** Bir sorğuya ən çox neçə şəkil (serverdəki AiLimits:MaxImagesPerRequest ilə eyni). */
export const AI_MAX_IMAGES = 3;

interface QuotaContextValue {
  quota: AiQuota | null;
  refresh: () => void;
  /** Funksiya istifadə oluna bilərmi (limit bilinmirsə — bəli, server özü yoxlayır). */
  canUse: (feature: AiFeatureKey) => boolean;
  get: (feature: AiFeatureKey) => AiFeatureQuota | undefined;
}

const QuotaContext = createContext<QuotaContextValue>({
  quota: null,
  refresh: () => {},
  canUse: () => true,
  get: () => undefined,
});

/** KSQ alətinin AI limitləri — bütün bölmələr eyni məlumatı görür, hər AI sorğusundan sonra yenilənir. */
export function KsqQuotaProvider({ children }: { children: ReactNode }) {
  const [quota, setQuota] = useState<AiQuota | null>(null);

  const refresh = useCallback(() => {
    ksqApi
      .quota()
      .then(setQuota)
      .catch(() => {
        /* limit məlumatı gəlməsə düymələr açıq qalır — server yenə də yoxlayır */
      });
  }, []);

  useEffect(() => refresh(), [refresh]);

  const value = useMemo<QuotaContextValue>(() => {
    const get = (feature: AiFeatureKey) => quota?.features.find((f) => f.feature === feature);
    return {
      quota,
      refresh,
      get,
      canUse: (feature) => {
        if (!quota) return true;
        if (quota.globalPaused) return false;
        if (quota.unlimited) return true;
        const item = get(feature);
        return !item || item.remaining > 0;
      },
    };
  }, [quota, refresh]);

  return <QuotaContext.Provider value={value}>{children}</QuotaContext.Provider>;
}

export function useKsqQuota() {
  return useContext(QuotaContext);
}

function exhaustedText(item: AiFeatureQuota) {
  switch (item.feature) {
    case 'card':
      return 'Bu ayın kart limiti bitdi, gələn ayın 1-də yenilənəcək. Cavabları əllə qeyd edə bilərsiniz.';
    case 'openGrade':
      return 'Pulsuz yoxlamalarınız bitdi. Balı əllə yaza bilərsiniz. Daha çox yoxlama üçün bizimlə əlaqə saxlayın:';
    case 'solve':
      return 'Sual vərəqindən açar çıxarmaq üçün pulsuz limitiniz bitdi. Açarı əllə qeyd edə bilərsiniz. Daha çox üçün bizimlə əlaqə saxlayın:';
    default:
      return `Bu ay üçün "${item.label}" limiti bitdi, gələn ayın 1-də yenilənəcək. Məlumatı əllə daxil edə bilərsiniz.`;
  }
}

function ContactLinks() {
  return (
    <>
      {' '}
      <a href={`tel:${SELLER_PHONE_HREF}`} className="font-semibold underline">
        {SELLER_PHONE}
      </a>
      ,{' '}
      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold underline">
        {SUPPORT_EMAIL}
      </a>
    </>
  );
}

/**
 * AI düyməsinin yanındakı qeyd: qalan say ("Bu ay kart oxuma: 230/250 qalıb")
 * və ya limit bitəndə nə etmək lazım olduğu.
 */
export function QuotaNote({ feature, className = '' }: { feature: AiFeatureKey; className?: string }) {
  const { quota, get } = useKsqQuota();
  if (!quota) return null;

  if (quota.globalPaused) {
    return (
      <p className={`text-[13px] font-medium text-paid-text ${className}`}>
        {quota.budgetPaused
          ? 'AI funksiyaları bu ay üçün dayandırılıb, gələn ayın 1-də bərpa olunacaq.'
          : 'Bu gün AI funksiyaları müvəqqəti dayandırılıb, sabah bərpa olunacaq.'}{' '}
        Cavabları və balları əllə qeyd edə bilərsiniz.
      </p>
    );
  }

  if (quota.unlimited) {
    return <p className={`text-[12px] text-brand-faint ${className}`}>Admin hesabı: limitsiz</p>;
  }

  const item = get(feature);
  if (!item) return null;

  if (item.remaining <= 0) {
    const contact = item.feature === 'openGrade' || item.feature === 'solve';
    return (
      <p className={`text-[13px] font-medium text-paid-text ${className}`}>
        {exhaustedText(item)}
        {contact && <ContactLinks />}
      </p>
    );
  }

  const prefix = item.period === 'month' ? `Bu ay ${item.label.toLocaleLowerCase('az')}` : item.label;
  return (
    <p className={`text-[12px] text-brand-muted ${className}`}>
      {prefix}: <strong className="text-brand-navy">{item.remaining}/{item.limit}</strong> qalıb
    </p>
  );
}
