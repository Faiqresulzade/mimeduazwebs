import { useRef, useState, type ChangeEvent, type FocusEvent } from 'react';
import { useToast } from '../../../../hooks/useToast';
import {
  autoFormula,
  buildFormula,
  eraseFormula,
  MATH_SYMBOLS,
  SYMBOLS,
  TEMPLATES,
  toScript,
  typeScript,
  type FormulaTemplate,
  type ScriptKind,
} from '../../../../lib/formula';
import { Button } from '../../../ui/Button';
import { Input } from '../../../ui/Input';
import { MathText } from '../../../ui/MathText';

type Field = HTMLInputElement | HTMLTextAreaElement;

/**
 * İndeks/qüvvət düymələri (Word-dəki kimi: bas, yaz, yenidən bas), işarələr və düstur şablonları.
 * Sahədən çıxanda «H2O» özü «H₂O» olur; müəllim geri düzəldərsə, həmin yazı bir daha çevrilmir.
 */
export function useFormulaTools() {
  const { toast } = useToast();
  const active = useRef<{ id: string; element: Field; set: (value: string) => void } | null>(null);
  const skipped = useRef(new Map<string, Set<string>>());
  const [mode, setMode] = useState<ScriptKind | null>(null);
  const [math, setMath] = useState(false);
  const [template, setTemplate] = useState<{ item: FormulaTemplate; at: [number, number] } | null>(null);

  function convert(id: string, value: string) {
    if (!skipped.current.has(id)) skipped.current.set(id, new Set());
    return autoFormula(value, skipped.current.get(id));
  }

  /** Sahəyə verilir: dəyər, dəyişmə və fokus. */
  function bind(id: string, value: string, set: (value: string) => void) {
    return {
      value,
      onChange: (event: ChangeEvent<Field>) => {
        const element = event.currentTarget;
        const caret = element.selectionStart ?? element.value.length;
        const erased = eraseFormula(value, element.value);
        const typed = mode && !erased ? typeScript(value, element.value, mode) : null;
        if (typed && !typed.keep) setMode(null);
        const next = erased?.text ?? typed?.text ?? element.value;
        if (next !== element.value) {
          element.value = next;
          element.setSelectionRange(erased?.caret ?? caret, erased?.caret ?? caret);
        }
        set(next);
      },
      onFocus: (event: FocusEvent<Field>) => {
        if (active.current?.id !== id) setMode(null);
        active.current = { id, element: event.currentTarget, set };
      },
      onBlur: (event: FocusEvent<Field>) => {
        const current = event.currentTarget.value;
        const next = convert(id, current);
        if (next !== current) set(next);
      },
    };
  }

  function forget() {
    skipped.current.clear();
    setMode(null);
    setTemplate(null);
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

  function field() {
    const element = active.current?.element;
    if (element?.isConnected) return element;
    toast('Əvvəlcə yazdığınız sahəyə toxunun.');
    return null;
  }

  function script(kind: ScriptKind) {
    const element = field();
    if (!element) return;
    const start = element.selectionStart ?? 0;
    const end = element.selectionEnd ?? 0;
    if (start === end) {
      setMode(mode === kind ? null : kind);
      element.focus();
      return;
    }
    const next = toScript(element.value.slice(start, end), kind);
    if (next === null) return toast('Yalnız rəqəm, + və − işarəsi indeks ola bilər.');
    replace(start, end, next);
  }

  function insert(symbol: string) {
    const element = field();
    if (element) replace(element.selectionStart ?? 0, element.selectionEnd ?? 0, symbol);
  }

  function openTemplate(item: FormulaTemplate) {
    const element = field();
    if (element) setTemplate({ item, at: [element.selectionStart ?? 0, element.selectionEnd ?? 0] });
  }

  const key = (on = false) =>
    `inline-flex h-10 min-w-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border px-2 font-heading text-[15px] font-semibold ${
      on ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-border bg-white text-brand-navy hover:bg-brand-hoverBg'
    }`;
  const row = 'flex gap-1.5 overflow-x-auto';
  const symbolKeys = (symbols: string[]) =>
    symbols.map((symbol) => (
      <button key={symbol} type="button" className={key()} onClick={() => insert(symbol)}>
        {symbol}
      </button>
    ));

  const toolbar = (
    <div className="space-y-1.5 rounded-xl bg-brand-chipBg p-2">
      {/* mousedown dayandırılır ki, düymə basılanda yazı sahəsi fokusu (və klaviatura) itməsin. */}
      <div role="toolbar" aria-label="İndeks və işarələr" onMouseDown={(event) => event.preventDefault()} className="space-y-1.5">
        <div className={row}>
          <button type="button" className={key(mode === 'sub')} aria-pressed={mode === 'sub'} aria-label="Aşağı indeks" onClick={() => script('sub')}>
            x₂
          </button>
          <button type="button" className={key(mode === 'sup')} aria-pressed={mode === 'sup'} aria-label="Yuxarı indeks" onClick={() => script('sup')}>
            x²
          </button>
          <button type="button" className={key(math)} aria-expanded={math} onClick={() => setMath(!math)}>
            Riyaziyyat
          </button>
          {symbolKeys(SYMBOLS)}
        </div>
        {math && (
          <>
            <div className={row}>
              {TEMPLATES.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  className={key(template?.item === item)}
                  title={item.title}
                  aria-label={item.title}
                  onClick={() => openTemplate(item)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className={row}>{symbolKeys(MATH_SYMBOLS)}</div>
          </>
        )}
      </div>
      {template && (
        <TemplateForm
          key={template.item.title}
          template={template.item}
          onCancel={() => setTemplate(null)}
          onInsert={(formula) => {
            setTemplate(null);
            if (field()) replace(template.at[0], template.at[1], formula);
          }}
        />
      )}
    </div>
  );

  return { bind, convert, toolbar, forget };
}

function TemplateForm({
  template,
  onInsert,
  onCancel,
}: {
  template: FormulaTemplate;
  onInsert: (formula: string) => void;
  onCancel: () => void;
}) {
  const [values, setValues] = useState<string[]>(() => template.fields.map(() => ''));
  const formula = buildFormula(template, values);

  return (
    <div
      className="space-y-3 rounded-lg border border-brand-border bg-white p-3"
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
        event.preventDefault();
        if (formula) onInsert(formula);
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {template.fields.map((item, index) => (
          <Input
            key={item.label}
            name={`formula-${index}`}
            label={item.label}
            autoFocus={index === 0}
            autoComplete="off"
            value={values[index]}
            onChange={(event) => setValues(values.map((value, i) => (i === index ? event.target.value : value)))}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!formula} onClick={() => formula && onInsert(formula)}>
          Yerləşdir
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Bağla
        </Button>
        {formula ? (
          <MathText text={formula} className="text-lg text-brand-navy" />
        ) : (
          <span className="text-xs text-brand-faint">Məs. x^2+1 yazmaq olar</span>
        )}
      </div>
    </div>
  );
}
