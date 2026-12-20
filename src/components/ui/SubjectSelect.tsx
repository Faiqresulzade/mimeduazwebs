import { useState } from 'react';
import { SUBJECTS, subjectLabel } from '../../lib/constants';
import { Input } from './Input';
import { Select } from './Select';

const OTHER = '__diger';

interface Props {
  name: string;
  label: string;
  value: string;
  onChange: (subject: string) => void;
}

/** Məktəb fənləri + «Digər»: siyahıda olmayan fənni müəllim özü yazır. Boş dəyər — hələ seçilməyib. */
export function SubjectSelect({ name, label, value, onChange }: Props) {
  const known = (SUBJECTS as readonly string[]).includes(value);
  const [other, setOther] = useState(false);
  const showOther = other || (value !== '' && !known);

  return (
    <div className="space-y-3">
      <Select
        name={name}
        label={label}
        value={showOther ? OTHER : value}
        onChange={(event) => {
          const next = event.target.value;
          setOther(next === OTHER);
          onChange(next === OTHER ? '' : next);
        }}
      >
        <option value="" disabled>
          Fənni seçin
        </option>
        {SUBJECTS.map((item) => (
          <option key={item} value={item}>
            {subjectLabel(item)}
          </option>
        ))}
        <option value={OTHER}>Digər…</option>
      </Select>
      {showOther && (
        <Input
          name={`${name}-diger`}
          aria-label="Digər fənnin adı"
          value={value}
          maxLength={60}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Fənnin və ya mövzunun adını yazın"
        />
      )}
    </div>
  );
}
