/**
 * İndeks və qüvvət: mətn adi Unicode işarələri ilə saxlanılır (H₂O, x²), ona görə hər yerdə —
 * köhnə tətbiqdə, Excel-də də düzgün görünür. `$...$` arasındakı LaTeX-ə toxunulmur.
 */
const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '−': '₋', n: 'ₙ', x: 'ₓ',
};
const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻', n: 'ⁿ',
};
export type ScriptKind = 'sub' | 'sup';
const MAPS = { sub: SUB, sup: SUP };

/** Seçilmiş işarələri indeksə/qüvvətə çevirir; artıq çevrilibsə geri qaytarır. null — belə işarə yoxdur. */
export function toScript(text: string, kind: ScriptKind): string | null {
  const map = MAPS[kind];
  const back = Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k === '−' ? '-' : k]));
  const chars = [...text];
  if (chars.every((c) => back[c])) return chars.map((c) => back[c]).join('');
  // Digər növdən keçid: x² seçilib «x₂» basılıb.
  const other = MAPS[kind === 'sub' ? 'sup' : 'sub'];
  const fromOther = Object.fromEntries(Object.entries(other).map(([k, v]) => [v, k]));
  const out = chars.map((c) => map[c] ?? map[fromOther[c]] ?? (c === ' ' ? '' : null));
  return out.some((c) => c === null) ? null : out.join('');
}

const ELEMENTS = new Set(
  ('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu').split(' '),
);
/** Tək elementdən ibarət maddələr. F2 və I2 yoxdur: biologiyada «F2 nəsli», cədvəldə «I2» yazılır. */
const SIMPLE = new Set(['H2', 'O2', 'O3', 'N2', 'Cl2', 'Br2', 'P4', 'S8']);
/** Element işarələrinə oxşayan, amma düstur olmayan yazılar. */
const NOT_FORMULA = /^(USB|CSS|IP|PC|PS|COP|BP|SOS|HB)\d+$|^B2[BC]$/;

function isFormula(token: string) {
  if (!/\d/.test(token) || NOT_FORMULA.test(token)) return false;
  // Düsturda «1» və sıfırla başlayan indeks yazılmır (H1N1, C01).
  if (token.match(/\d+/g)!.some((n) => n === '1' || n.startsWith('0'))) return false;
  const symbols = token.match(/[A-Z][a-z]?/g) ?? [];
  if (!symbols.every((s) => ELEMENTS.has(s))) return false;
  return symbols.length > 1 || SIMPLE.has(token);
}

// Lookbehind işlədilmir — köhnə iPhone-larda (iOS 16.3-ə qədər) səhifəni sındırır.
const TOKEN = /(^|[^\p{L}\p{N}])(\d*)((?:[A-Z][a-z]?\d{0,2}|[([](?:[A-Z][a-z]?\d{0,2}|\((?:[A-Z][a-z]?\d{0,2})+\)\d{0,2})+[)\]]\d{0,2})+)(?![\p{L}\p{N}])/gu;
const subscript = (s: string) => s.replace(/\d/g, (d) => SUB[d]);

/**
 * «H2O» → «H₂O», «x^2» → «x²», «SO4^2-» → «SO₄²⁻». `skip` — müəllimin geri qaytardığı yazılar;
 * çevrilənlər ora əlavə olunur ki, düzəltdiyi yazı ikinci dəfə çevrilməsin.
 */
export function autoFormula(text: string, skip: Set<string> = new Set()): string {
  return text
    .split(/(\$[^$]+\$|https?:\/\/\S+)/g)
    .map((part, index) => {
      if (index % 2) return part;
      return part
        .replace(TOKEN, (all, before: string, factor: string, body: string) => {
          if (!isFormula(body) || skip.has(body)) return all;
          skip.add(body);
          return before + factor + subscript(body);
        })
        .replace(/\^\(?([0-9+\-−n]+)\)?/g, (all, power: string) => {
          if (skip.has(all)) return all;
          skip.add(all);
          return toScript(power, 'sup') ?? all;
        });
    })
    .join('');
}
