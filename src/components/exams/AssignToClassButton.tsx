import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import type { Exam } from '../../types';
import { Button } from '../ui/Button';

/** Hazır pulsuz sınağı müəllim öz sinfinə verir: sinif kodu və nəticələr paneldə açılır. */
export function AssignToClassButton({ exam, size }: { exam: Exam; size?: 'sm' }) {
  const navigate = useNavigate();
  const { isAuthenticated, isPupil } = useAuth();
  const { toast } = useToast();

  if (isPupil || exam.isPaid || exam.isPrivate || exam.trainingId || exam.status !== 'Approved') return null;

  function open() {
    if (!isAuthenticated) {
      toast('Sınağı sinfinizə vermək üçün müəllim hesabınıza daxil olun.');
      navigate('/giris');
      return;
    }
    navigate(`/panel/sinaqlarim/${exam.id}`);
  }

  return (
    <Button size={size} fullWidth variant="secondary" onClick={open}>
      Sinfimə ver
    </Button>
  );
}
