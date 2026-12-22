import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import type { Exam } from '../../types';
import { Button } from '../ui/Button';

/**
 * Hazır pulsuz sınağı müəllim öz sinfinə verir: sinif kodu və nəticələr paneldə açılır.
 * Yalnız müəllim hesabında görünür — şagird və qonaq sadəcə sınağı işləyir.
 */
export function AssignToClassButton({ exam, size }: { exam: Exam; size?: 'sm' }) {
  const navigate = useNavigate();
  const { canPublishResources } = useAuth();

  if (!canPublishResources || exam.isPaid || exam.isPrivate || exam.trainingId || exam.status !== 'Approved') return null;

  return (
    <Button size={size} fullWidth variant="secondary" onClick={() => navigate(`/panel/sinaqlarim/${exam.id}`)}>
      Sinfimə ver
    </Button>
  );
}
