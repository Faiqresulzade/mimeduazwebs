import type { TeacherFolder } from '../types';

/**
 * Hazır olmayan qovluq: admin təsviri «Tezliklə» sözü ilə başlayır — qiymət və qoşulma gizlənir.
 * Söz təsvirdən silinən kimi satış açılır. Artıq girişi olan müəllimə qovluq adi qaydada görünür.
 */
export const isComingSoon = (folder: Pick<TeacherFolder, 'description' | 'hasAccess'>) =>
  !folder.hasAccess && folder.description.trim().toLocaleLowerCase('az').startsWith('tezliklə');
