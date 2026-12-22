import { useRef, type FocusEvent } from 'react';
import { useToast } from '../../../../hooks/useToast';
import { autoFormula, toScript, type ScriptKind } from '../../../../lib/formula';

type Field = HTMLInputElement | HTMLTextAreaElement;

const SYMBOLS = ['→', '⇌', '↑', '↓', '·', '°', '±', '×', '÷', '√', '≤', '≥', '≠', 'π', 'Δ', 'α', 'β'];

/**
 * İndeks/qüvvət düymələri və avtomatik düstur: sahədən çıxanda «H2O» özü «H₂O» olur.
 * Müəllim geri düzəldərsə, həmin yazı bir daha çevrilmir.
 */
export function useFormulaTools() {
  const { toast } = useToast();
  const active = useRef<{ element: Field; set: (value: string) => void } | null>(null);
  const skipped = useRef(new Map<string, Set<string>>());

  function convert(id: string, value: string) {
    if (!skipped.current.has(id)) skipped.current.set(id, new Set());
    return autoFormula(value, skipped.current.get(id));
  }

  /** Sahənin `value`/`onChange`-i ilə yanaşı verilir. */
  function bind(id: string, set: (value: string) => void) {
    return {
      onFocus: (event: FocusEvent<Field>) => {
        active.current = { element: event.currentTarget, set };
      },
      onBlur: (event: FocusEvent<Field>) => {
        const value = event.currentTarget.value;
        const next = convert(id, value);
        if (next !== value) set(next);
      },
    };
  }

  function forget() {
    skipped.current.clear();
  }

  function replace(start: number, end: number, text: string) {
    const { element, set } = active.current!;
    set(element.value.slice(0, start) + text + element.value.slice(end));
    const caret = start + text.length;
    requestAnimationFrame(() => {
      element.focus();
      element.setSelectionRange(caret, caret);
    });
  }

  function script(kind: ScriptKind) {
    const element = active.current?.element;
    if (!element?.isConnected) return toast('Əvvəlcə yazdığınız sahəyə toxunun.');
    let start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? 0;
    // Heç nə seçilməyibsə — kursordan əvvəlki rəqəm (və ya ion yükü: 2-).
    if (start === end) {
      const before = element.value.slice(0, end).match(/\d*[+\-−]$|[\d₀-₉⁰¹²³⁴-⁹]+$/);
      if (!before) return toast(`Rəqəmi yazın, sonra ${kind === 'sub' ? 'x₂' : 'x²'} düyməsini basın.`);
      start = end - before[0].length;
    }
    const next = toScript(element.value.slice(start, end), kind);
    if (next === null) return toast('Yalnız rəqəm, + və − işarəsi indeks ola bilər.');
    replace(start, end, next);
  }

  function insert(symbol: string) {
    const element = active.current?.element;
    if (!element?.isConnected) return toast('Əvvəlcə yazdığınız sahəyə toxunun.');
    replace(element.selectionStart ?? 0, element.selectionEnd ?? 0, symbol);
  }

  const key =
    'inline-flex h-10 min-w-10 shrink-0 items-center justify-center rounded-lg border border-brand-border bg-white px-2 font-heading text-[15px] font-semibold text-brand-navy hover:bg-brand-hoverBg';

  // mousedown dayandırılır ki, düymə basılanda yazı sahəsi fokusu (və klaviatura) itməsin.
  const toolbar = (
    <div
      role="toolbar"
      aria-label="İndeks və işarələr"
      onMouseDown={(event) => event.preventDefault()}
      className="flex gap-1.5 overflow-x-auto rounded-xl bg-brand-chipBg p-2"
    >
      <button type="button" className={key} onClick={() => script('sub')} aria-label="Aşağı indeks">
        x₂
      </button>
      <button type="button" className={key} onClick={() => script('sup')} aria-label="Yuxarı indeks">
        x²
      </button>
      {SYMBOLS.map((symbol) => (
        <button key={symbol} type="button" className={key} onClick={() => insert(symbol)}>
          {symbol}
        </button>
      ))}
    </div>
  );

  return { bind, convert, toolbar, forget };
}
