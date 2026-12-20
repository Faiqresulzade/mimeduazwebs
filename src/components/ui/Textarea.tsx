import type { TextareaHTMLAttributes } from 'react';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  hint?: string;
}

/** `Input` görünüşündə çoxsətirli sahə. */
export function Textarea({ label, hint, id, className = '', rows = 8, ...rest }: TextareaProps) {
  const fieldId = id ?? rest.name;
  return (
    <label className="block" htmlFor={fieldId}>
      {label && (
        <span className="mb-1.5 block font-heading text-[13px] font-semibold text-brand-slate">{label}</span>
      )}
      <textarea
        id={fieldId}
        rows={rows}
        className={`w-full rounded-xl border border-brand-border bg-white px-4 py-3 text-base leading-relaxed text-brand-ink transition placeholder:text-brand-faint focus:border-brand-blue lg:text-sm ${className}`}
        {...rest}
      />
      {hint && <span className="mt-1.5 block text-xs text-brand-faint">{hint}</span>}
    </label>
  );
}
