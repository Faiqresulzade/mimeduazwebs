import { useEffect, useState } from 'react';
import { trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import type { LessonInput, TrainingLesson } from '../../../types';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Spinner } from '../../ui/Spinner';

const toInput = (lesson: TrainingLesson): LessonInput => ({
  id: lesson.id,
  title: lesson.title,
  description: lesson.description,
  videoUrl: lesson.videoUrl ?? undefined,
  durationMinutes: lesson.durationMinutes ?? undefined,
});

/** Təlimin video izahları: yalnız təlimə yazılanlar görür. */
export function TrainingVideosPanel({
  trainingId,
  onCountChange,
}: {
  trainingId: string;
  onCountChange: (count: number) => void;
}) {
  const { toast } = useToast();
  const [lessons, setLessons] = useState<TrainingLesson[] | null>(null);
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    trainingsApi
      .lessons(trainingId)
      .then((data) => !cancelled && setLessons(data.lessons))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Videolar yüklənmədi.')));
    return () => {
      cancelled = true;
    };
  }, [trainingId]);

  async function save(mode: 'append' | 'replace', next: LessonInput[], message: string) {
    setBusy(true);
    setError(null);
    try {
      const data = await trainingsApi.saveLessons(trainingId, { mode, lessons: next });
      setLessons(data.lessons);
      onCountChange(data.lessons.length);
      toast(message);
      return true;
    } catch (err) {
      setError(apiErrorMessage(err, 'Yadda saxlanmadı.'));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!title.trim()) return setError('Videonun adını yazın.');
    if (!/^https?:\/\/\S+$/i.test(videoUrl.trim())) return setError('Videonun tam linkini yazın (https:// ilə).');
    const added = await save(
      'append',
      [{ title: title.trim(), description: '', videoUrl: videoUrl.trim() }],
      'Video əlavə edildi.',
    );
    if (added) {
      setTitle('');
      setVideoUrl('');
    }
  }

  return (
    <div className="mt-4 space-y-3 rounded-xl bg-brand-chipBg p-4">
      <p className="text-sm text-brand-slate">Videoları yalnız bu təlimə yazılan müəllimlər görür.</p>
      {lessons === null && !error && <Spinner />}
      {lessons && lessons.length > 0 && (
        <ol className="space-y-2">
          {lessons.map((lesson, index) => (
            <li key={lesson.id} className="flex items-center justify-between gap-3 rounded-lg bg-white px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block font-medium text-brand-navy">
                  {index + 1}. {lesson.title}
                </span>
                {lesson.videoUrl && (
                  <a
                    href={lesson.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate text-[13px] text-brand-blue"
                  >
                    {lesson.videoUrl}
                  </a>
                )}
              </span>
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`«${lesson.title}» silinsin?`)) return;
                  void save('replace', lessons.filter((item) => item.id !== lesson.id).map(toInput), 'Video silindi.');
                }}
              >
                Sil
              </Button>
            </li>
          ))}
        </ol>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          name={`video-title-${trainingId}`}
          label="Videonun adı"
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Canva ilə iş: giriş"
        />
        <Input
          name={`video-url-${trainingId}`}
          type="url"
          label="Video linki"
          value={videoUrl}
          onChange={(event) => setVideoUrl(event.target.value)}
          placeholder="https://drive.google.com/…"
          hint="Drive: videonu «Məhdud» saxlayın, yazılan müəllimlərin Gmail-i sizə bildirişlə gələcək. YouTube: «Siyahıda olmayan» edin."
        />
      </div>
      <ErrorNote message={error} />
      <Button size="sm" disabled={busy} onClick={add}>
        {busy ? 'Saxlanılır…' : 'Video əlavə et'}
      </Button>
    </div>
  );
}
