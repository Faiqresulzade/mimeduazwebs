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
export function autoFormula(text: string, skip: Pick<Set<string>, 'has'> & { add: (item: string) => unknown } = new Set<string>()): string {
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

/** Kimyada bunlar maddədir (başqa fəndə F2 nəsil, I2 xana ola bilər). */
const CHEMISTRY_SIMPLE = /(^|[^\p{L}\p{N}])(\d*)(F2|I2|S2|S6)(?![\p{L}\p{N}+\-−])/gu;
/** Yükü olan mürəkkəb ionlar: «SO42-», «SO4 2-», «NH4+». Tənlikdəki «+» yük deyil — ardınca maddə gəlir. */
const ION = /(^|[^\p{L}\p{N}])(\d*)(SO[34]|S2O3|CO3|SiO3|HPO4|CrO4|Cr2O7|MnO4|PO[34]|NO[23]|HCO3|HSO[34]|H2PO4|ClO[234]?|AlO2|CH3COO|OH|NH4|H3O)( ?\d[+\-−]|[+\-−])(?![\p{L}\p{N}+])(?!\s*[\d\p{Lu}([])/gu;
/** Mənfi/müsbət yükün qiyməti ionunkuna uyğun olmalıdır, yoxsa bu, tire və ya tənlikdir. */
const ION_CHARGE: Record<string, string> = {
  SO3: '2-', SO4: '2-', S2O3: '2-', CO3: '2-', SiO3: '2-', HPO4: '2-', CrO4: '2-', Cr2O7: '2-', PO4: '3-', PO3: '-', NH4: '+', H3O: '+',
};
const METAL_ION = /(^|[^\p{L}\p{N}])((?:Mg|Ca|Sr|Ba|Zn|Mn|Ni|Co|Sn|Pb|Hg|Cd|Cu|Fe|Cr)2|(?:Al|Fe|Cr)3)\+(?![\p{L}\p{N}+])(?!\s*[\d\p{Lu}([])/gu;
/** Elektron quruluşu: «1s22s22p6», «3d5 4s1». */
const SHELLS = /(^|[^\p{L}\p{N}])((?:[1-7](?:s[12]|p[1-6]|d(?:10|[1-9])|f(?:1[0-4]|[1-9])))+)(?![\p{L}\p{N}])/gu;
/** Ümumi formul: «CxHy», «CnH2n+2», «CnH2n+1OH». */
const GENERAL = /(^|[^\p{L}\p{N}$])(\d*)C([xn])H(2n[+\-−]\d|2n|[yn]|\d{1,2})(COOH|OH|O[zx2-9]?)?(?![\p{L}\p{N}])/gu;

/**
 * Fayldan oxunan mətn: AI indeksləri bəzən adi rəqəm kimi yazır («CO2», «SO42-»). `chemistry` — yük,
 * elektron quruluşu və «CxHy» yalnız kimya fənnində çevrilir. Təkrar tətbiq etmək olar.
 */
export function importedFormula(text: string, chemistry: boolean): string {
  // Müəllim hələ heç nəyi geri qaytarmayıb — eyni maddə mətndə neçə dəfə varsa, hamısı çevrilir.
  const plain = { has: () => false, add: () => undefined };
  if (!chemistry) return autoFormula(text, plain);
  const ready = text
    .split(/(\$[^$]+\$|https?:\/\/\S+)/g)
    .map((part, index) =>
      index % 2
        ? part
        : part
            .replace(GENERAL, (all, before: string, factor: string, c: string, h: string, tail = '') => {
              // «CnH2n+2O2»: +2 indeksdir, yoxsa oksigenin əmsalı — bilinmir.
              if (/[+\-−]/.test(h) && /^O./.test(tail) && tail !== 'OH') return all;
              const end = tail.replace(/^O([zx2-9])$/, 'O}_{$1}\\mathrm{');
              return `${before}$${factor}\\mathrm{C}_{${c}}\\mathrm{H}_{${h.replace('−', '-')}}${tail ? `\\mathrm{${end}}`.replace('\\mathrm{}', '') : ''}$`;
            })
            .replace(ION, (all, before: string, factor: string, ion: string, charge: string) =>
              charge.trim().replace('−', '-') === (ION_CHARGE[ion] ?? '-')
                ? before + factor + subscript(ion) + toScript(charge.trim(), 'sup')
                : all,
            )
            .replace(METAL_ION, (_, before: string, ion: string) => `${before}${ion.slice(0, -1)}${SUP[ion.slice(-1)]}⁺`)
            .replace(SHELLS, (_, before: string, shells: string) =>
              before + shells.replace(/([spdf])(10|1[1-4](?![spdf])|\d)/g, (_all, orbital: string, count: string) => orbital + toScript(count, 'sup')),
            )
            .replace(CHEMISTRY_SIMPLE, (_, before: string, factor: string, body: string) => before + factor + subscript(body)),
    )
    .join('');
  return autoFormula(ready, plain);
}

const isScript = (char: string | undefined, kind: ScriptKind) => Boolean(char) && Object.values(MAPS[kind]).includes(char!);

/**
 * Word-dəki kimi: x₂ basılıbsa, sahəyə yeni yazılan rəqəm və işarələr dərhal indeksə düşür. Hərf və ya
 * boşluq yazılanda rejim özü bağlanır (`keep: false`); `n` və `x` yalnız indeksin əvvəlində indeks olur.
 */
export function typeScript(prev: string, next: string, kind: ScriptKind): { text: string; keep: boolean } {
  const added = next.length - prev.length;
  if (added <= 0) return { text: next, keep: true };
  let start = 0;
  while (start < prev.length && prev[start] === next[start]) start += 1;
  // Avtomatik düzəliş kimi başqa dəyişikliyə toxunulmur.
  if (prev.slice(start) !== next.slice(start + added)) return { text: next, keep: true };

  let out = '';
  let keep = true;
  for (const char of next.slice(start, start + added)) {
    const mapped = MAPS[kind][char];
    const before = out ? out[out.length - 1] : next[start - 1];
    if (keep && mapped && !(/[a-z]/.test(char) && isScript(before, kind))) out += mapped;
    else {
      keep = false;
      out += char;
    }
  }
  return { text: next.slice(0, start) + out + next.slice(start + added), keep };
}

/** Qurulmuş düsturun (`$\frac…$`) kənarındakı `$` silinəndə bütün düstur silinir. */
export function eraseFormula(prev: string, next: string): { text: string; caret: number } | null {
  if (prev.length - next.length !== 1) return null;
  let at = 0;
  while (at < next.length && prev[at] === next[at]) at += 1;
  if (prev[at] !== '$') return null;
  const closing = (prev.slice(0, at).match(/\$/g)?.length ?? 0) % 2 === 1;
  const start = closing ? prev.lastIndexOf('$', at - 1) : at;
  const end = closing ? at : prev.indexOf('$', at + 1);
  if (end < 0 || !prev.slice(start, end).includes('\\')) return null;
  return { text: prev.slice(0, start) + prev.slice(end + 1), caret: start };
}

const FUNCTIONS: Record<string, string> = {
  arcsin: '\\arcsin ', arccos: '\\arccos ', arctg: '\\operatorname{arctg}', arcctg: '\\operatorname{arcctg}',
  sin: '\\sin ', cos: '\\cos ', tg: '\\operatorname{tg}', ctg: '\\operatorname{ctg}', log: '\\log ', lg: '\\lg ', ln: '\\ln ', lim: '\\lim ',
};

/** Müəllimin adi yazısı (x²+1, sinx, √3) → LaTeX. */
export function toLatex(plain: string): string {
  const back = (map: Record<string, string>) =>
    Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k === '−' ? '-' : k]));
  const sub = back(SUB);
  const sup = back(SUP);
  return plain
    .replace(/\$/g, '')
    .replace(/([%#&])/g, '\\$1')
    .replace(/\\?[A-Za-z]+/g, (word) => {
      if (word[0] === '\\') return word;
      const name = /^(arcsin|arccos|arcctg|arctg|sin|cos|ctg|tg|log|lg|ln|lim)([a-z]?)$/.exec(word);
      return name ? FUNCTIONS[name[1]] + name[2] : word;
    })
    .replace(/[₀-₉₊₋ₙₓ]+/g, (run) => `_{${[...run].map((c) => sub[c]).join('')}}`)
    .replace(/[⁰¹²³⁴-⁹⁺⁻ⁿ]+/g, (run) => `^{${[...run].map((c) => sup[c]).join('')}}`)
    .replace(/([\^_])\(([^()]*)\)/g, '$1{$2}')
    .replace(/([\^_])(-?[0-9]+)/g, '$1{$2}')
    .replace(/√\(([^()]*)\)/g, '\\sqrt{$1}')
    .replace(/√([0-9]+|[a-z])/gi, '\\sqrt{$1}')
    .trim();
}

export const SYMBOLS = ['→', '⇌', '↑', '↓', '·', '°', '±', '×', '÷', '≤', '≥', '≠', 'π', 'Δ', 'α', 'β'];
export const MATH_SYMBOLS = [
  '√', '∞', '∈', '∉', '∪', '∩', '⊂', '∅', '∠', '⊥', '∥', '≈', '≡', '⇒', '⇔', 'γ', 'θ', 'λ', 'μ', 'ρ', 'σ', 'φ', 'ω', 'Ω',
];

export interface FormulaTemplate {
  label: string;
  title: string;
  fields: { label: string; optional?: boolean }[];
  build: (...values: string[]) => string;
}

/** Bir sətrə sığmayan düsturlar: müəllim xanaları doldurur, LaTeX-i özümüz yazırıq. */
export const TEMPLATES: FormulaTemplate[] = [
  { label: 'a⁄b', title: 'Kəsr', fields: [{ label: 'Surət' }, { label: 'Məxrəc' }], build: (a, b) => `\\frac{${a}}{${b}}` },
  {
    label: '√x', title: 'Kök', fields: [{ label: 'Kök altı' }, { label: 'Dərəcə (kvadrat kökdə boş)', optional: true }],
    build: (a, n) => (n ? `\\sqrt[${n}]{${a}}` : `\\sqrt{${a}}`),
  },
  { label: 'aˣ', title: 'Qüvvət', fields: [{ label: 'Əsas' }, { label: 'Qüvvət' }], build: (a, n) => `{${/^([0-9.,]+|[a-z]|\(.*\))$/i.test(a) ? a : `\\left(${a}\\right)`}}^{${n}}` },
  { label: 'logₐ', title: 'Loqarifm', fields: [{ label: 'Əsas' }, { label: 'Ədəd' }], build: (a, b) => `\\log_{${a}}{${b}}` },
  {
    label: 'lim', title: 'Limit', fields: [{ label: 'Şərt (x→0)' }, { label: 'İfadə' }],
    build: (a, b) => `\\lim\\limits_{${a}}{${b}}`,
  },
  {
    label: '∫', title: 'İnteqral',
    fields: [{ label: 'İfadə (x²dx)' }, { label: 'Aşağı hədd', optional: true }, { label: 'Yuxarı hədd', optional: true }],
    build: (f, a, b) => `\\int${a ? `_{${a}}` : ''}${b ? `^{${b}}` : ''} ${f}`,
  },
  {
    label: '∑', title: 'Cəm', fields: [{ label: 'İfadə' }, { label: 'Aşağıda (i=1)', optional: true }, { label: 'Yuxarıda (n)', optional: true }],
    build: (f, a, b) => `\\sum\\limits${a ? `_{${a}}` : ''}${b ? `^{${b}}` : ''} ${f}`,
  },
  {
    label: '{ sistem', title: 'Sistem', fields: [{ label: '1-ci sətir' }, { label: '2-ci sətir' }, { label: '3-cü sətir', optional: true }],
    build: (...rows) => `\\begin{cases}${rows.filter(Boolean).join(' \\\\ ')}\\end{cases}`,
  },
  { label: 'a⃗', title: 'Vektor', fields: [{ label: 'Vektor (a, AB)' }], build: (a) => `\\overrightarrow{${a}}` },
];

/** Doldurulmuş şablon → `$…$`; vacib xana boşdursa null. */
export function buildFormula(template: FormulaTemplate, values: string[]): string | null {
  if (template.fields.some((field, i) => !field.optional && !values[i]?.trim())) return null;
  return `$${template.build(...template.fields.map((_, i) => toLatex(values[i] ?? '')))}$`;
}
