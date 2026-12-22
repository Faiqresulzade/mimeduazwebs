import type { ExamContent } from '../../../../types';
import { StatusBadge } from '../../../ui/Badge';

export function ExamStatusBadge({ exam }: { exam: Pick<ExamContent, 'status'> & { isPrivate?: boolean; trainingId?: string | null } }) {
  if (exam.trainingId) return <StatusBadge tone="info">Təlim imtahanı</StatusBadge>;
  if (exam.isPrivate) return <StatusBadge tone="free">Öz sinfim üçün</StatusBadge>;
  if (exam.status === 'Approved') return <StatusBadge tone="free">Saytdadır</StatusBadge>;
  if (exam.status === 'Pending') return <StatusBadge tone="info">Moderasiyada</StatusBadge>;
  return <StatusBadge tone="danger">Rədd edilib</StatusBadge>;
}
