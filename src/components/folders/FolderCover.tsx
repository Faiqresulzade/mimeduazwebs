import type { TeacherFolder } from '../../types';
import { Icon } from '../ui/Icon';

/** Posteri yüklənməyən qovluq üçün 4:5 üzlük. */
export function FolderCover({ folder }: { folder: TeacherFolder }) {
  return (
    <span className="flex aspect-[4/5] w-full flex-col justify-between overflow-hidden rounded-xl bg-brand-blue p-6 text-white">
      <span className="flex items-start justify-between gap-3">
        <span className="rounded-pill bg-white/15 px-3 py-1 text-[13px] font-semibold">{folder.subject}</span>
        <Icon name="folder-outline" size={44} className="text-white/70" />
      </span>
      <span>
        <span className="line-clamp-5 block font-heading text-2xl font-bold leading-tight">{folder.name}</span>
        <span className="mt-4 block space-y-1.5 text-[13px] text-white/85">
          {folder.contents.slice(0, 4).map((line, index) => (
            <span key={index} className="block truncate">
              • {line}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
