export interface Region {
  name: string;
  /** Mərkəzi poçt şöbəsinin indeksi. null — bir neçə indeks var və ya dəqiqləşdirilməyib, müəllim özü yazır. */
  postalCode: string | null;
}

/**
 * Şəhər və rayonlar, mərkəzi poçt şöbəsinin indeksi ilə. Kəndlərin öz indeksi ola bilər.
 * Mənbə: açıq xəritə və ensiklopediya siyahıları (29.12.2026). Azərpoçtun rəsmi siyahısı alınanda tutuşdurulmalıdır.
 */
const LIST = `Abşeron 0100|Ağcabədi 0400|Ağdam 0200|Ağdaş 0300|Ağdərə|Ağstafa 0500|Ağsu 0600|Astara 0700|Babək 6700
Bakı|Balakən 0800|Bərdə 0900|Beyləqan 1200|Biləsuvar 1300|Cəbrayıl|Cəlilabad 1500|Culfa 7200|Daşkəsən 1600|Füzuli 1900
Gədəbəy 2100|Gəncə 2000|Goranboy 2200|Göyçay 2300|Göygöl 2500|Hacıqabul 2400|Xaçmaz 2700|Xankəndi|Xızı|Xocalı|Xocavənd
İmişli 3000|İsmayıllı 3100|Kəlbəcər|Kəngərli 7400|Kürdəmir 3300|Qax 3400|Qazax 3500|Qəbələ 3600|Qobustan 3700|Quba 4000
Qubadlı|Qusar 3800|Laçın|Lənkəran 4200|Lerik 4300|Masallı 4400|Mingəçevir 4500|Naftalan 4600|Naxçıvan 7000|Neftçala 4700
Oğuz 4800|Ordubad 6900|Saatlı 4900|Sabirabad 5400|Salyan 5200|Samux 5100|Sədərək 7300|Siyəzən 5300|Sumqayıt 5000
Şabran 1700|Şahbuz 7100|Şamaxı 5600|Şəki 5500|Şəmkir 5700|Şərur 6800|Şirvan 1800|Şuşa|Tərtər 5900|Tovuz 6000|Ucar 6100
Yardımlı 6500|Yevlax 6600|Zaqatala 6200|Zəngilan|Zərdab 6300`;

export const REGIONS: Region[] = LIST.split(/[|\n]/).map((entry) => {
  const [, name, code] = /^(\D+?)(?: (\d{4}))?$/.exec(entry)!;
  return { name, postalCode: code ? `AZ${code}` : null };
});

const LATIN: Record<string, string> = { ə: 'e', ı: 'i', ö: 'o', ü: 'u', ğ: 'g', ş: 's', ç: 'c' };

/** Azərbaycan hərfləri olmayan klaviatura ilə də tapılsın: "Seki" → "Şəki". */
const fold = (text: string) =>
  text
    .trim()
    .toLocaleLowerCase('az')
    .replace(/i̇/g, 'i')
    .replace(/[əıöüğşç]/g, (letter) => LATIN[letter]);

export function findRegions(query: string): Region[] {
  const text = fold(query);
  if (!text) return REGIONS;
  return REGIONS.filter((region) => fold(region.name).includes(text)).sort(
    (a, b) => Number(fold(b.name).startsWith(text)) - Number(fold(a.name).startsWith(text)),
  );
}

export const exactRegion = (query: string) => REGIONS.find((region) => fold(region.name) === fold(query)) ?? null;
