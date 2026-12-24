import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { certificatesApi, fileUrl, trainingsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { FormatBadge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Textarea } from '../../ui/Textarea';
import { restoreLines } from '../../../lib/multiline';
import { Select } from '../../ui/Select';
import { Spinner } from '../../ui/Spinner';
import { formatNumber, formatPrice } from '../../../lib/format';
import type { Training, TrainingFormat } from '../../../types';
import { NewTrainingForm, POSTER_ACCEPT, POSTER_MAX_MB, TRAINING_FORMATS } from './NewTrainingForm';
import { DurationFields } from './DurationFields';
import { SyllabusEditor, syllabusLines } from './SyllabusEditor';
import { heldDateLabel, isRecording, isTrainingOver } from '../../../lib/trainingDates';
import { PosterEditor } from './PosterEditor';
import { TrainingFinishPanel } from './TrainingFinishPanel';
import { TrainingVideosPanel } from './TrainingVideosPanel';
import { TrainingEnrollmentsPanel } from './TrainingEnrollmentsPanel';

interface EditState {
  name: string;
  format: TrainingFormat;
  description: string;
  price: number;
  durationHours: number;
  metaLabel: string;
  seatLimit: string;
  startDate: string;
  endDate: string;
  /** Proqram, hər sətir bir maddə. Serverdən yüklənənə qədər null — onda saxlananda toxunulmur. */
  syllabus: string | null;
  /** Yeni yüklənmiş poster — proqram ona görə avtomatik təklif olunur. */
  posterFile: File | null;
  autoKey: string | null;
}

const FORMATS = TRAINING_FORMATS;

export default function AdminTrainingsTab() {
  const { toast } = useToast();
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [enrollmentsId, setEnrollmentsId] = useState<string | null>(null);
  const [posterId, setPosterId] = useState<string | null>(null);
  const [finishId, setFinishId] = useState<string | null>(null);
  const [videosId, setVideosId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const editingIdRef = useRef<string | null>(null);
  editingIdRef.current = editingId;

  useEffect(() => {
    let cancelled = false;
    trainingsApi
      .list()
      .then((data) => !cancelled && setTrainings(data))
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Təlimlər yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function issue(trainingId: string) {
    const fullName = (names[trainingId] ?? '').trim();
    if (fullName.length < 3) {
      toast('Müəllimin e-poçtunu yazın.');
      return;
    }

    setBusyId(trainingId);
    try {
      const certificate = await certificatesApi.issue(fullName, trainingId);
      toast(`Sertifikat verildi: ${certificate.holderName} · ${certificate.code}`);
      setNames((current) => ({ ...current, [trainingId]: '' }));
    } catch (err) {
      toast(apiErrorMessage(err, 'Sertifikat verilmədi.'));
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(training: Training, posterFile: File | null = null) {
    setEditingId(training.id);
    setConfirmDeleteId(null);
    setEditError(null);
    setEdit({
      name: training.name,
      format: training.format,
      description: restoreLines(training.description),
      price: training.price,
      durationHours: training.durationHours,
      metaLabel: training.metaLabel,
      seatLimit: training.seatLimit === null ? '' : String(training.seatLimit),
      startDate: training.startDate ?? '',
      endDate: training.endDate ?? '',
      syllabus: null,
      posterFile,
      autoKey: null,
    });

    // Proqram siyahıda gəlmir — detaldan yüklənir. Yeni poster varsa, proqram ona görə təklif olunur.
    trainingsApi
      .get(training.id)
      .then((detail) =>
        setEdit((current) =>
          current && editingIdRef.current === training.id
            ? {
                ...current,
                syllabus: detail.syllabus
                  .slice()
                  .sort((a, b) => a.orderIndex - b.orderIndex)
                  .map((item) => item.text)
                  .join('\n'),
                autoKey: posterFile ? `${posterFile.name}|${posterFile.size}|${Date.now()}` : null,
              }
            : current,
        ),
      )
      .catch(() =>
        setEdit((current) => (current && editingIdRef.current === training.id ? { ...current, syllabus: '' } : current)),
      );
  }

  async function saveEdit(trainingId: string) {
    if (!edit) return;

    if (edit.name.trim().length < 5) {
      setEditError('Təlimin adı ən azı 5 simvol olsun.');
      return;
    }
    if (!edit.metaLabel || !edit.durationHours) {
      setEditError('Təlimin neçə gün və gündə neçə saat olduğunu yazın.');
      return;
    }
    if (edit.format === 'Live' && edit.seatLimit.trim() === '') {
      setEditError('Canlı təlim üçün yer sayı məcburidir.');
      return;
    }

    if (edit.endDate && (!edit.startDate || edit.endDate < edit.startDate)) {
      setEditError('Bitmə tarixi başlama tarixindən əvvəl ola bilməz.');
      return;
    }

    setBusyId(trainingId);
    try {
      const updated = await trainingsApi.update(trainingId, {
        name: edit.name.trim(),
        format: edit.format,
        description: edit.description.trim(),
        price: edit.price,
        durationHours: edit.durationHours,
        metaLabel: edit.metaLabel.trim(),
        seatLimit: edit.seatLimit.trim() === '' ? null : Number(edit.seatLimit),
        startDate: edit.startDate || null,
        endDate: edit.endDate || null,
        // null (hələ yüklənməyib) → proqrama toxunulmur; boş siyahı → proqram silinir.
        syllabus: edit.syllabus === null ? null : syllabusLines(edit.syllabus),
      });

      setTrainings((current) =>
        current.map((item) => (item.id === trainingId ? { ...item, ...updated } : item)),
      );
      setEditingId(null);
      setEdit(null);
      toast('Təlim yeniləndi.');
    } catch (err) {
      // 400 — yer limiti mövcud qeydiyyat sayından aşağı endirilib.
      setEditError(apiErrorMessage(err, 'Təlim yenilənmədi.'));
    } finally {
      setBusyId(null);
    }
  }

  async function uploadPoster(trainingId: string, file: File | undefined) {
    if (!file) return;
    if (file.size > POSTER_MAX_MB * 1024 * 1024) {
      toast(`Şəklin ölçüsü ${POSTER_MAX_MB} MB-dan çox ola bilməz.`);
      return;
    }

    setBusyId(trainingId);
    try {
      const updated = await trainingsApi.uploadPoster(trainingId, file);
      setTrainings((current) =>
        current.map((item) => (item.id === trainingId ? { ...item, posterUrl: updated.posterUrl, posterOutdated: false } : item)),
      );
      // Proqram yeni posterə uyğunlaşdırılır: redaktə açılır, AI təklif edir, admin baxıb saxlayır.
      startEdit({ ...updated }, file);
      toast('Poster yükləndi. Proqram posterə görə hazırlanır — yoxlayıb "Yadda saxla" basın.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Poster yüklənmədi.'));
    } finally {
      setBusyId(null);
    }
  }

  async function keepPoster(trainingId: string) {
    setBusyId(trainingId);
    try {
      await trainingsApi.keepPoster(trainingId);
      setTrainings((current) =>
        current.map((item) => (item.id === trainingId ? { ...item, posterOutdated: false } : item)),
      );
    } catch (err) {
      toast(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  async function removePoster(trainingId: string) {
    setBusyId(trainingId);
    try {
      await trainingsApi.removePoster(trainingId);
      setTrainings((current) =>
        current.map((item) => (item.id === trainingId ? { ...item, posterUrl: null, posterOutdated: false } : item)),
      );
      toast('Poster silindi.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Poster silinmədi.'));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(trainingId: string) {
    setBusyId(trainingId);
    try {
      await trainingsApi.remove(trainingId);
      setTrainings((current) => current.filter((item) => item.id !== trainingId));
      setConfirmDeleteId(null);
      toast('Təlim silindi.');
    } catch (err) {
      // 409 — qeydiyyatı olan təlim silinmir: keçirilibsə arxivə çıxarılır.
      toast(
        apiErrorMessage(err, 'Bu təlimə qeydiyyat var, silinə bilməz.') +
          ' Keçirilmiş təlimi «Keçirilib» ilə bağlayın, qeydiyyatlara isə «Qeydiyyatlar» ilə baxın.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function unarchive(trainingId: string) {
    setBusyId(trainingId);
    try {
      const updated = await trainingsApi.unarchive(trainingId);
      setTrainings((current) =>
        current.map((item) => (item.id === trainingId ? { ...item, isArchived: updated.isArchived ?? false, posterOutdated: updated.posterOutdated } : item)),
      );
      toast('Təlim arxivdən qaytarıldı. Yeni tarixi «Redaktə et» ilə yazın.');
    } catch (err) {
      toast(apiErrorMessage(err, 'Əməliyyat alınmadı.'));
    } finally {
      setBusyId(null);
    }
  }

  const archivedCount = trainings.filter((item) => item.isArchived).length;
  const visible = trainings.filter((item) => showArchived || !item.isArchived);

  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-brand-navy">Təlimlər</h2>
          <p className="mt-1.5 text-sm text-brand-muted">
            Yeni təlim, redaktə, poster, videolar, yekun imtahan, arxiv və əl ilə sertifikat vermə.
          </p>
          {archivedCount > 0 && (
            <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-sm text-brand-slate">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(event) => setShowArchived(event.target.checked)}
              />
              Arxivdəki təlimləri göstər ({archivedCount})
            </label>
          )}
        </div>
        {!creating && (
          <Button size="sm" onClick={() => setCreating(true)}>
            + Yeni təlim
          </Button>
        )}
      </div>

      {creating && (
        <NewTrainingForm
          onCancel={() => setCreating(false)}
          onCreated={(training) => {
            setTrainings((current) => [training, ...current]);
            setCreating(false);
          }}
        />
      )}

      <ul className="mt-5 space-y-3">
        {visible.map((training) => (
          <li key={training.id} className={`card ${training.isArchived ? 'opacity-75' : ''}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <FormatBadge format={training.format} />
                  {training.isArchived && (
                    <span className="rounded-pill bg-brand-chipBg px-2.5 py-0.5 text-xs font-medium text-brand-slate">
                      Arxivdə · keçirilib
                    </span>
                  )}
                </div>
                <h3 className="mt-3 font-heading text-[15px] font-semibold text-brand-navy">
                  {training.name}
                </h3>
                <p className="mt-1 text-sm text-brand-muted">
                  {formatNumber(training.seatsTaken)} nəfər yazılıb ·{' '}
                  {training.seatLimit === null ? 'limitsiz' : `${training.seatLimit} yer`} ·{' '}
                  {training.lessonCount} dərs
                </p>
                {heldDateLabel(training) && (
                  <p className="mt-1 text-sm text-brand-muted">
                    {isTrainingOver(training) || isRecording(training) ? 'Keçirilmə tarixi' : 'Tarix'}:{' '}
                    {heldDateLabel(training)} {training.startDate?.slice(0, 4)}
                    {isRecording(training) && ' (yalnız siz görürsünüz)'}
                  </p>
                )}
              </div>
              <span className="font-heading text-lg font-bold text-brand-navy">
                {formatPrice(training.price)}
              </span>
            </div>

            {editingId === training.id && edit ? (
              <div className="mt-4 space-y-3 border-t border-brand-borderLight pt-4">
                <Input
                  name={`name-${training.id}`}
                  label="Ad"
                  value={edit.name}
                  onChange={(event) => setEdit({ ...edit, name: event.target.value })}
                />
                <Textarea
                  name={`description-${training.id}`}
                  label="Təsvir"
                  value={edit.description}
                  onChange={(event) =>
                    setEdit({ ...edit, description: event.target.value })
                  }
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    name={`format-${training.id}`}
                    label="Format"
                    value={edit.format}
                    onChange={(event) =>
                      setEdit({ ...edit, format: event.target.value as TrainingFormat })
                    }
                  >
                    {FORMATS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Select>

                  <Input
                    name={`price-${training.id}`}
                    type="number"
                    min={0}
                    step={0.5}
                    label="Qiymət (₼)"
                    value={edit.price}
                    onChange={(event) =>
                      setEdit({ ...edit, price: Number(event.target.value) })
                    }
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    name={`start-${training.id}`}
                    type="date"
                    label="Başlama tarixi"
                    value={edit.startDate}
                    onChange={(event) => setEdit({ ...edit, startDate: event.target.value })}
                  />
                  <Input
                    name={`end-${training.id}`}
                    type="date"
                    label="Bitmə tarixi"
                    min={edit.startDate || undefined}
                    value={edit.endDate}
                    onChange={(event) => setEdit({ ...edit, endDate: event.target.value })}
                  />
                </div>

                <DurationFields
                  name={training.id}
                  metaLabel={edit.metaLabel}
                  durationHours={edit.durationHours}
                  startDate={edit.startDate}
                  endDate={edit.endDate}
                  onChange={(value) => setEdit((current) => (current ? { ...current, ...value } : current))}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    name={`seatLimit-${training.id}`}
                    type="number"
                    min={training.seatsTaken}
                    label="Yer sayı"
                    value={edit.seatLimit}
                    onChange={(event) =>
                      setEdit({ ...edit, seatLimit: event.target.value })
                    }
                    hint={`Boş = limitsiz. Ən azı ${training.seatsTaken}.`}
                  />
                </div>

                {edit.syllabus === null ? (
                  <p className="text-[13px] text-brand-muted">Proqram yüklənir…</p>
                ) : (
                  <SyllabusEditor
                    name={`syllabus-${training.id}`}
                    value={edit.syllabus}
                    onChange={(syllabus) => setEdit((current) => (current ? { ...current, syllabus } : current))}
                    getContext={() => ({
                      name: edit.name,
                      description: edit.description,
                      format: edit.format,
                      metaLabel: edit.metaLabel,
                      durationHours: edit.durationHours,
                      poster: edit.posterFile ?? (training.posterUrl ? fileUrl(training.posterUrl) : null),
                    })}
                    autoKey={edit.autoKey}
                  />
                )}

                <ErrorNote message={editError} />

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={busyId === training.id}
                    onClick={() => saveEdit(training.id)}
                  >
                    Yadda saxla
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(null);
                      setEdit(null);
                      setEditError(null);
                    }}
                  >
                    İmtina
                  </Button>
                </div>
              </div>
            ) : confirmDeleteId === training.id ? (
              <div className="mt-4 rounded-xl bg-danger-bg p-4">
                <p className="text-sm font-medium text-danger-text">
                  «{training.name}» silinsin? Qeydiyyatı olan təlim silinmir — keçirilmiş təlim üçün «Keçirilib» basın.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={busyId === training.id}
                    onClick={() => remove(training.id)}
                  >
                    Bəli, sil
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    İmtina
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap gap-2 border-t border-brand-borderLight pt-4">
                  <Button size="sm" variant="secondary" onClick={() => startEdit(training)}>
                    Redaktə et
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setEnrollmentsId(enrollmentsId === training.id ? null : training.id)}
                  >
                    Qeydiyyatlar ({formatNumber(training.seatsTaken)})
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setVideosId(videosId === training.id ? null : training.id)}
                  >
                    Videolar ({training.lessonCount})
                  </Button>
                  <Link
                    to={
                      training.examId
                        ? `/panel/sinaqlarim/${training.examId}`
                        : `/panel/sinaqlarim/yeni?telim=${training.id}`
                    }
                  >
                    <Button size="sm" variant="secondary">
                      {training.examId ? 'İmtahan və nəticələr' : 'İmtahan qur'}
                    </Button>
                  </Link>
                  {training.isArchived && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busyId === training.id}
                      onClick={() => unarchive(training.id)}
                    >
                      Arxivdən qaytar
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setFinishId(finishId === training.id ? null : training.id)}
                  >
                    {training.isArchived ? 'Videoyazısını yayımla' : 'Keçirilib'}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => setConfirmDeleteId(training.id)}
                  >
                    Sil
                  </Button>
                </div>

                {finishId === training.id && (
                  <TrainingFinishPanel
                    training={training}
                    onClose={() => setFinishId(null)}
                    onDone={(updated) => {
                      setTrainings((current) =>
                        current.map((item) => (item.id === training.id ? { ...item, ...updated } : item)),
                      );
                      setFinishId(null);
                    }}
                  />
                )}

                {videosId === training.id && (
                  <TrainingVideosPanel
                    trainingId={training.id}
                    onCountChange={(lessonCount) =>
                      setTrainings((current) =>
                        current.map((item) => (item.id === training.id ? { ...item, lessonCount } : item)),
                      )
                    }
                  />
                )}

                {enrollmentsId === training.id && (
                  <TrainingEnrollmentsPanel
                    trainingId={training.id}
                    trainingName={training.name}
                    onClose={() => setEnrollmentsId(null)}
                    onDrivePendingChange={(drivePending) =>
                      setTrainings((current) =>
                        current.map((item) => (item.id === training.id ? { ...item, drivePending } : item)),
                      )
                    }
                    onCountChange={(count) =>
                      setTrainings((current) =>
                        current.map((item) =>
                          item.id === training.id
                            ? {
                                ...item,
                                seatsTaken: count,
                                seatsLeft: item.seatLimit === null ? null : Math.max(0, item.seatLimit - count),
                              }
                            : item,
                        ),
                      )
                    }
                  />
                )}

                {!training.isArchived && training.format !== 'Video' && isTrainingOver(training) ? (
                  <p className="mt-4 rounded-xl bg-paid-bg px-4 py-3 text-sm font-medium text-paid-text">
                    Bu təlimin vaxtı bitib. «Keçirilib» basıb seçin: arxivə, yoxsa videoyazı.
                  </p>
                ) : (
                  training.posterOutdated &&
                  !training.isArchived && (
                    <div className="mt-4 rounded-xl bg-paid-bg px-4 py-3 text-sm text-paid-text">
                      <p className="font-medium">Posterdə köhnə tarix qalıb, dəyişmək lazımdır.</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => setPosterId(training.id)}>
                          Posteri düzəlt
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === training.id}
                          onClick={() => keepPoster(training.id)}
                        >
                          Poster düzgündür
                        </Button>
                      </div>
                    </div>
                  )
                )}

                {Boolean(training.drivePending) && enrollmentsId !== training.id && (
                  <p className="mt-4 rounded-xl bg-paid-bg px-4 py-3 text-sm font-medium text-paid-text">
                    {training.drivePending} müəllim Drive girişi gözləyir. «Qeydiyyatlar» basın.
                  </p>
                )}

                {posterId === training.id && training.posterUrl && (
                  <PosterEditor
                    training={training}
                    onClose={() => setPosterId(null)}
                    onSaved={(updated) => {
                      setTrainings((current) =>
                        current.map((item) =>
                          item.id === training.id
                            ? { ...item, posterUrl: updated.posterUrl, posterOutdated: false }
                            : item,
                        ),
                      );
                      setPosterId(null);
                    }}
                  />
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-brand-borderLight pt-4">
                  {training.posterUrl ? (
                    <img
                      src={fileUrl(training.posterUrl)}
                      alt=""
                      className="h-20 w-20 rounded-lg border border-brand-borderLight bg-brand-chipBg object-contain"
                    />
                  ) : (
                    <span className="text-sm text-brand-muted">Poster yoxdur (istəyə bağlıdır).</span>
                  )}
                  <label
                    className={`inline-flex cursor-pointer items-center rounded-pill border border-brand-border px-3 py-1.5 text-sm font-medium text-brand-navy hover:bg-brand-hoverBg ${
                      busyId === training.id ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    {training.posterUrl ? 'Posteri dəyiş' : 'Poster yüklə'}
                    <input
                      type="file"
                      accept={POSTER_ACCEPT}
                      className="sr-only"
                      onChange={(event) => {
                        void uploadPoster(training.id, event.target.files?.[0]);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  {training.posterUrl && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPosterId(posterId === training.id ? null : training.id)}
                    >
                      Posteri düzəlt
                    </Button>
                  )}
                  {training.posterUrl && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === training.id}
                      onClick={() => removePoster(training.id)}
                    >
                      Posteri sil
                    </Button>
                  )}
                  <span className="text-xs text-brand-faint">JPG, PNG, WEBP · maks. {POSTER_MAX_MB} MB</span>
                </div>

                <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-brand-borderLight pt-4">
                  <div className="min-w-[220px] flex-1">
                    <Input
                      name={`holder-${training.id}`}
                      label="Müəllimin saytdakı e-poçtu"
                      value={names[training.id] ?? ''}
                      onChange={(event) =>
                        setNames((current) => ({
                          ...current,
                          [training.id]: event.target.value,
                        }))
                      }
                      type="email"
                      placeholder="nigar@gmail.com"
                    />
                  </div>
                  <Button
                    size="sm"
                    disabled={busyId === training.id}
                    onClick={() => issue(training.id)}
                  >
                    Sertifikat ver
                  </Button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
