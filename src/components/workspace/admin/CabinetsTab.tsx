import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cabinetsApi, examsApi } from '../../../api';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import type { CreateExamRequest } from '../../../types';
import type { Cabinet, CabinetMember, CabinetSummary, SaveCabinetLesson } from '../../../types/cabinet';
import { Button } from '../../ui/Button';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Spinner } from '../../ui/Spinner';
import { Textarea } from '../../ui/Textarea';
import { planSchedule } from '../../../lib/cabinetSchedule';
import { formatPhone } from '../../../lib/format';

const SUBJECTS = ['Kimya', 'Kurikulum', 'Aylıq sınaq'];

/** Sınaq faylında qrafik və cədvəl şəkilləri data URL kimi gəlir — əvvəlcə yüklənir, sonra ünvanı yazılır. */
type ExamFile = Omit<CreateExamRequest, 'sections'> & {
  sections: (Omit<CreateExamRequest['sections'][number], 'questions'> & {
    questions: (CreateExamRequest['sections'][number]['questions'][number] & { image?: string })[];
  })[];
};

async function uploadImages(file: ExamFile): Promise<CreateExamRequest> {
  const sections: CreateExamRequest['sections'] = [];
  for (const section of file.sections) {
    const questions: CreateExamRequest['sections'][number]['questions'] = [];
    for (const { image, ...question } of section.questions) {
      if (image) {
        const [head, body] = image.split(',');
        const bytes = Uint8Array.from(atob(body), (char) => char.charCodeAt(0));
        const type = /data:(.*?);/.exec(head)?.[1] ?? 'image/png';
        const { imagePath } = await examsApi.uploadImage(new File([bytes], 'sual.png', { type }));
        questions.push({ ...question, imagePath });
      } else {
        questions.push(question);
      }
    }
    sections.push({ ...section, questions });
  }
  return { ...file, sections };
}

/** ISO → <input type="datetime-local"> (brauzerin öz saatı ilə). */
function toLocal(iso: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function CabinetsTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<CabinetSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    cabinetsApi
      .list()
      .then((data) => {
        setItems(data);
        if (data.length === 1) setOpenId(data[0].id);
      })
      .catch((err) => setError(apiErrorMessage(err, 'Kabinetlər yüklənmədi.')));
  }, []);

  async function create() {
    try {
      const created = await cabinetsApi.create({ name, isOpen: false, meetUrl: null });
      setItems(await cabinetsApi.list());
      setName('');
      setOpenId(created.id);
    } catch (err) {
      toast(apiErrorMessage(err, 'Kabinet yaradılmadı.'));
    }
  }

  if (error) return <ErrorNote message={error} />;
  if (!items) return <Spinner />;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Kabinetlər</h2>
      <p className="mt-1.5 text-sm text-brand-muted">
        Müəllim və abituriyent qruplarının dərsləri, bölmə sınaqları və nəticələri. Hər qrup üçün ayrıca kabinet yaradın. Kabineti açana qədər onu yalnız siz görürsünüz.
      </p>

      <div className="card mt-5 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <Input name="cabinet-name" label="Yeni qrup" placeholder="Kimya hazırlığı" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button size="sm" disabled={!name.trim()} onClick={create}>
          Yarat
        </Button>
      </div>

      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li key={item.id} className="card">
            <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpenId(openId === item.id ? null : item.id)}>
              <span>
                <span className="block font-heading text-[15px] font-semibold text-brand-navy">{item.name}</span>
                <span className="mt-0.5 block text-sm text-brand-muted">
                  {item.lessonCount} dərs · {item.memberCount} iştirakçı
                </span>
              </span>
              <span className="text-sm font-semibold text-brand-blue">{openId === item.id ? 'Bağla' : 'İdarə et'}</span>
            </button>
            {openId === item.id && <CabinetEditor id={item.id} onSaved={() => cabinetsApi.list().then(setItems).catch(() => undefined)} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CabinetEditor({ id, onSaved }: { id: string; onSaved: () => void }) {
  const { toast } = useToast();
  const [data, setData] = useState<Cabinet | null>(null);
  const [lessons, setLessons] = useState<SaveCabinetLesson[]>([]);
  const [meta, setMeta] = useState({ name: '', isOpen: false, meetUrl: '' });
  const [titles, setTitles] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  function show(cabinet: Cabinet) {
    setData(cabinet);
    setMeta({ name: cabinet.name, isOpen: cabinet.isOpen, meetUrl: cabinet.meetUrl ?? '' });
    setLessons(
      cabinet.lessons.map(({ id: lessonId, subject, title, startsAt, durationMinutes, videoUrl }) => ({
        id: lessonId,
        subject,
        title,
        startsAt,
        durationMinutes,
        videoUrl,
      })),
    );
    setDirty(false);
  }

  useEffect(() => {
    cabinetsApi
      .get(id)
      .then(show)
      .catch((err) => toast(apiErrorMessage(err, 'Kabinet açılmadı.')));
  }, [id, toast]);

  async function run(action: () => Promise<Cabinet>, done: string) {
    setBusy(true);
    try {
      show(await action());
      onSaved();
      toast(done);
    } catch (err) {
      toast(apiErrorMessage(err, 'Yadda saxlanmadı.'));
    } finally {
      setBusy(false);
    }
  }

  const save = () =>
    run(async () => {
      await cabinetsApi.update(id, { ...meta, meetUrl: meta.meetUrl.trim() || null });
      return cabinetsApi.saveLessons(id, lessons);
    }, 'Yadda saxlandı.');

  function change(index: number, patch: Partial<SaveCabinetLesson>) {
    setLessons((current) => current.map((lesson, i) => (i === index ? { ...lesson, ...patch } : lesson)));
    setDirty(true);
  }

  function addTitles() {
    const added = titles
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title) => ({ id: null, subject: SUBJECTS[0], title, startsAt: null, durationMinutes: 90, videoUrl: null }));
    setLessons((current) => [...current, ...added]);
    setTitles('');
    setDirty(true);
  }

  async function uploadExam(lessonId: string, file: File) {
    let exam: ExamFile;
    try {
      exam = JSON.parse(await file.text()) as ExamFile;
      if (!Array.isArray(exam.sections)) throw new Error();
    } catch {
      toast('Bu, sınaq faylı deyil. Claude-un hazırladığı .json faylını seçin.');
      return;
    }
    await run(async () => cabinetsApi.setExam(id, lessonId, await uploadImages(exam)), 'Sınaq dərsə qoyuldu.');
  }

  async function importExams() {
    setBusy(true);
    try {
      const result = await cabinetsApi.importExams();
      show(await cabinetsApi.get(id));
      const notes = [
        result.attached ? `${result.attached} sınaq dərsə qoyuldu.` : 'Yeni sınaq yoxdur.',
        ...result.problems,
        ...(result.unmatched.length ? [`Mövzusu tapılmayan fayl: ${result.unmatched.join(', ')}`] : []),
      ];
      toast(notes.join(' '));
    } catch (err) {
      toast(apiErrorMessage(err, 'Drive yoxlanmadı.'));
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <Spinner />;

  return (
    <div className="mt-4 space-y-5 border-t border-brand-borderLight pt-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input name={`name-${id}`} label="Qrupun adı" value={meta.name} onChange={(e) => { setMeta({ ...meta, name: e.target.value }); setDirty(true); }} />
        <Input
          name={`meet-${id}`}
          label="Google Meet linki"
          placeholder="https://meet.google.com/…"
          hint="İştirakçı onu yalnız dərsə 1 saat qalmış görür."
          value={meta.meetUrl}
          onChange={(e) => { setMeta({ ...meta, meetUrl: e.target.value }); setDirty(true); }}
        />
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-brand-ink">
        <input type="checkbox" checked={meta.isOpen} onChange={(e) => { setMeta({ ...meta, isOpen: e.target.checked }); setDirty(true); }} />
        Kabinet iştirakçılara açıqdır
      </label>

      <div>
        <h3 className="font-heading text-base font-semibold text-brand-navy">Dərslər</h3>
        {lessons.length > 0 && (
          <SchedulePlanner
            onPlan={(plan) => {
              setLessons((current) => planSchedule(current, plan));
              setDirty(true);
              toast('Tarixlər yazıldı. Baxın və «Yadda saxla» basın.');
            }}
          />
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" disabled={busy || dirty} onClick={importExams}>
            Sınaqları indi yoxla
          </Button>
          <p className="min-w-[200px] flex-1 text-sm text-brand-muted">
            Sınaqlar Drive-dan özü gəlir: faylın adı dərsin mövzusu ilə eyni olmalıdır. Mövzunu dəyişsəniz, faylın adını da dəyişin.
          </p>
        </div>
        <ol className="mt-3 space-y-3">
          {lessons.map((lesson, index) => {
            const saved = data.lessons.find((item) => item.id === lesson.id);
            return (
              <li key={lesson.id ?? `yeni-${index}`} className="rounded-xl border border-brand-border p-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input name={`title-${id}-${index}`} label={`${index + 1}. Mövzu`} value={lesson.title} onChange={(e) => change(index, { title: e.target.value })} />
                  <Select name={`subject-${id}-${index}`} label="Fənn" value={lesson.subject} onChange={(e) => change(index, { subject: e.target.value })}>
                    {[...new Set([...SUBJECTS, lesson.subject])].map((subject) => (
                      <option key={subject}>{subject}</option>
                    ))}
                  </Select>
                  <Input
                    name={`start-${id}-${index}`}
                    type="datetime-local"
                    label="Dərsin vaxtı"
                    value={toLocal(lesson.startsAt)}
                    onChange={(e) => change(index, { startsAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
                  />
                  <Input name={`video-${id}-${index}`} label="Dərsin videosu" placeholder="YouTube və ya Drive linki" value={lesson.videoUrl ?? ''} onChange={(e) => change(index, { videoUrl: e.target.value || null })} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  {saved?.exam ? (
                    <>
                      <span className="font-medium text-free-text">
                        Sınaq var: {saved.exam.questionCount} sual, {saved.exam.durationMinutes} dəqiqə
                      </span>
                      <Link to={`/panel/sinaqlarim/${saved.exam.examId}`} className="font-semibold text-brand-blue">
                        Suallar və cavablar
                      </Link>
                      <button
                        type="button"
                        disabled={busy || dirty}
                        className="font-semibold text-danger-text disabled:opacity-50"
                        onClick={() => {
                          if (window.confirm('Bu sınaq dərsdən çıxarılıb silinsin?')) {
                            void run(() => cabinetsApi.removeExam(id, saved.id), 'Sınaq çıxarıldı.');
                          }
                        }}
                      >
                        Sınağı çıxar
                      </button>
                    </>
                  ) : saved && !dirty ? (
                    <label className="cursor-pointer rounded-pill border border-brand-border px-3 py-1.5 font-medium text-brand-navy hover:bg-brand-hoverBg">
                      Öz faylımı qoy
                      <input
                        type="file"
                        accept=".json,application/json"
                        className="sr-only"
                        disabled={busy}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (file) void uploadExam(saved.id, file);
                        }}
                      />
                    </label>
                  ) : (
                    <span className="text-brand-muted">Sınaq qoymaq üçün əvvəlcə yadda saxlayın.</span>
                  )}
                  {!saved?.exam && (
                    <button type="button" className="font-semibold text-danger-text" onClick={() => { setLessons((current) => current.filter((_, i) => i !== index)); setDirty(true); }}>
                      Sil
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <div className="mt-3 space-y-2">
          <Textarea name={`titles-${id}`} rows={3} label="Dərslərin mövzuları" placeholder={'Kimyanın ilk anlayışları\nMaddə miqdarı. Avoqadro qanunu'} hint="Hər sətirdə bir dərsin mövzusunu yazın, sonra «Siyahıya əlavə et» və «Yadda saxla» basın." value={titles} onChange={(e) => setTitles(e.target.value)} />
          <Button size="sm" variant="secondary" disabled={!titles.trim()} onClick={addTitles}>
            Siyahıya əlavə et
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={busy || !dirty} onClick={save}>
          {busy ? 'Gözləyin…' : 'Yadda saxla'}
        </Button>
        <Link to={`/kabinet/${id}`} className="text-sm font-semibold text-brand-blue">
          İştirakçının görəcəyi səhifəyə bax
        </Link>
      </div>

      <Members id={id} lessons={data.lessons} onChanged={onSaved} />
    </div>
  );
}

const WEEKDAYS = ['B.e.', 'Ç.a.', 'Ç.', 'C.a.', 'C.', 'Ş.', 'B.'];

function SchedulePlanner({ onPlan }: { onPlan: (plan: Parameters<typeof planSchedule>[1]) => void }) {
  const [plan, setPlan] = useState({ from: '', kimyaDays: [2, 5], kimyaTime: '', kurikulumDays: [7], kurikulumTime: '' });
  const ready =
    plan.from && (!plan.kimyaDays.length || plan.kimyaTime) && (!plan.kurikulumDays.length || plan.kurikulumTime) &&
    plan.kimyaDays.length + plan.kurikulumDays.length > 0;

  const row = (label: string, daysKey: 'kimyaDays' | 'kurikulumDays', timeKey: 'kimyaTime' | 'kurikulumTime') => (
    <div>
      <p className="text-sm font-medium text-brand-ink">{label}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {WEEKDAYS.map((name, index) => {
          const on = plan[daysKey].includes(index + 1);
          return (
            <button
              key={name}
              type="button"
              aria-pressed={on}
              className={`rounded-pill border px-3 py-1.5 text-sm font-medium ${on ? 'border-brand-blue bg-brand-blue text-white' : 'border-brand-border text-brand-navy'}`}
              onClick={() =>
                setPlan({ ...plan, [daysKey]: on ? plan[daysKey].filter((day) => day !== index + 1) : [...plan[daysKey], index + 1] })
              }
            >
              {name}
            </button>
          );
        })}
      </div>
      <div className="mt-2">
        <Input name={timeKey} type="time" label="Saat" value={plan[timeKey]} onChange={(e) => setPlan({ ...plan, [timeKey]: e.target.value })} />
      </div>
    </div>
  );

  return (
    <div className="mt-3 space-y-4 rounded-xl border border-brand-border bg-brand-hoverBg p-3">
      <p className="font-heading text-[15px] font-semibold text-brand-navy">Cədvəli özü düzsün</p>
      <Input name="plan-from" type="date" label="Hansı tarixdən" value={plan.from} onChange={(e) => setPlan({ ...plan, from: e.target.value })} />
      <div className="grid gap-4 sm:grid-cols-2">
        {row('Kimya günləri', 'kimyaDays', 'kimyaTime')}
        {row('Kurikulum günləri', 'kurikulumDays', 'kurikulumTime')}
      </div>
      <Button size="sm" disabled={!ready} onClick={() => onPlan(plan)}>
        Tarixləri düz
      </Button>
      <p className="text-sm text-brand-muted">
        Mövzular siyahıdakı sıra ilə günlərə bölünür. Bu tarixdən əvvəlki dərslər dəyişmir, ona görə cədvəli sonradan da yeniləmək olar.
      </p>
    </div>
  );
}

function Members({ id, lessons, onChanged }: { id: string; lessons: Cabinet['lessons']; onChanged: () => void }) {
  const { toast } = useToast();
  const [members, setMembers] = useState<CabinetMember[]>([]);
  const [email, setEmail] = useState('');
  const withExam = lessons.filter((lesson) => lesson.exam);

  useEffect(() => {
    cabinetsApi.members(id).then(setMembers).catch(() => undefined);
  }, [id]);

  async function add() {
    try {
      setMembers(await cabinetsApi.addMember(id, email));
      setEmail('');
      onChanged();
    } catch (err) {
      toast(apiErrorMessage(err, 'İştirakçı əlavə olunmadı.'));
    }
  }

  async function remove(member: CabinetMember) {
    if (!window.confirm(`${member.fullName} bu kabinetdən çıxarılsın?`)) return;
    try {
      await cabinetsApi.removeMember(id, member.id);
      setMembers((current) => current.filter((item) => item.id !== member.id));
      onChanged();
    } catch (err) {
      toast(apiErrorMessage(err, 'İştirakçı çıxarılmadı.'));
    }
  }

  return (
    <div className="border-t border-brand-borderLight pt-4">
      <h3 className="font-heading text-base font-semibold text-brand-navy">İştirakçılar və nəticələr</h3>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[220px] flex-1">
          <Input name={`member-${id}`} type="email" label="İştirakçının saytdakı e-poçtu" placeholder="nigar@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <Button size="sm" disabled={!email.trim()} onClick={add}>
          Əlavə et
        </Button>
      </div>

      {members.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-brand-muted">
                <th className="py-2 pr-4 font-medium">İştirakçı</th>
                {withExam.map((lesson) => (
                  <th key={lesson.id} className="px-3 py-2 font-medium" title={lesson.title}>
                    {lesson.orderIndex + 1}-ci dərs
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id} className="border-t border-brand-borderLight">
                  <td className="py-2 pr-4">
                    <span className="block font-medium text-brand-navy">{member.fullName}</span>
                    <span className="block text-brand-muted">{member.phone ? formatPhone(member.phone) : member.email}</span>
                  </td>
                  {withExam.map((lesson) => {
                    const score = member.scores.find((item) => item.lessonId === lesson.id);
                    return (
                      <td key={lesson.id} className="whitespace-nowrap px-3 py-2">
                        {!score ? (
                          <span className="text-brand-faint">yazmayıb</span>
                        ) : score.status === 'Submitted' ? (
                          <Link to={`/panel/sinaqlarim/${lesson.exam!.examId}/cavab/sayt/${score.attemptId}`} className="font-semibold text-brand-blue">
                            {score.scorePercent}%{score.pendingCount > 0 && ', yoxlayın'}
                          </Link>
                        ) : score.status === 'InProgress' ? (
                          'yazır'
                        ) : (
                          'vaxtı bitib'
                        )}
                      </td>
                    );
                  })}
                  <td className="py-2 pl-3 text-right">
                    <button type="button" className="text-sm font-semibold text-danger-text" onClick={() => remove(member)}>
                      Çıxar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
