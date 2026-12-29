import { useToast } from '../../hooks/useToast';
import { Button } from '../ui/Button';

/** Telefonda paylaşma pəncərəsi (WhatsApp, Instagram…), kompüterdə linki köçürür. */
export function ShareButton({ title }: { title: string }) {
  const { toast } = useToast();

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Link köçürüldü.');
      }
    } catch (err) {
      // Pəncərəni bağlamaq xəta deyil.
      if ((err as Error).name !== 'AbortError') toast('Link paylaşılmadı.');
    }
  }

  return <Button onClick={share}>Paylaş</Button>;
}
