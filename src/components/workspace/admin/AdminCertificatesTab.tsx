import { useEffect, useState, type FormEvent } from 'react';
import { certificatesApi, trainingsApi } from '../../../api';
import { CertificateDownloadLinks } from '../../certificates/CertificateDownloadLinks';
import { CertificateDesignPanel } from './CertificateDesignPanel';
import { apiErrorMessage } from '../../../hooks/useApiError';
import { useToast } from '../../../hooks/useToast';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorNote } from '../../ui/ErrorNote';
import { Input } from '../../ui/Input';
import { Select } from '../../ui/Select';
import { Spinner } from '../../ui/Spinner';
import { formatDate } from '../../../lib/format';
import type { AdminCertificate, Training } from '../../../types';

const KIND = { Training: 'Təlim', Exam: 'Sınaq', Resource: 'Resurs imtahanı' } as const;

export default function AdminCertificatesTab() {
  const { toast } = useToast();
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [issued, setIssued] = useState<AdminCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [trainingId, setTrainingId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([trainingsApi.list(), certificatesApi.all()])
      .then(([data, certificates]) => {
        if (cancelled) return;
        setTrainings(data);
        setIssued(certificates);
        if (data.length > 0) setTrainingId(data[0].id);
      })
      .catch((err) => !cancelled && setError(apiErrorMessage(err, 'Sertifikatlar yüklənmədi.')))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleIssue(event: FormEvent) {
    event.preventDefault();

    if (fullName.trim().length < 3) {
      toast('Müəllimin e-poçtunu və ya adını yazın.');
      return;
    }

    setSubmitting(true);
    try {
      const certificate = await certificatesApi.issue(fullName.trim(), trainingId);
      setIssued(await certificatesApi.all());
      toast(`Sertifikat verildi: ${certificate.code}`);
      setFullName('');
    } catch (err) {
      toast(apiErrorMessage(err, 'Sertifikat verilmədi.'));
    } finally {
      setSubmitting(false);
    }
  }

  const needle = query.trim().toLocaleLowerCase('az');
  const visible = issued.filter((c) =>
    `${c.holderName} ${c.holderEmail ?? ''} ${c.code} ${c.title}`.toLocaleLowerCase('az').includes(needle),
  );

  if (loading) return <Spinner />;
  if (error) return <ErrorNote message={error} />;

  return (
    <section>
      <h2 className="font-heading text-xl font-bold text-brand-navy">Sertifikatlar</h2>

      <CertificateDesignPanel trainings={trainings} />

      <form onSubmit={handleIssue} className="card mt-5">
        <h3 className="font-heading text-base font-bold text-brand-navy">
          Əl ilə sertifikat ver
        </h3>
        <p className="mt-1.5 text-sm text-brand-muted">
          Yekun imtahandan keçən sertifikatı özü alır. Buradan yalnız istisna hallarda verin.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input
            name="fullName"
            label="Müəllimin e-poçtu və ya adı"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="ad@gmail.com"
          />
          <Select
            name="trainingId"
            label="Təlim"
            value={trainingId}
            onChange={(event) => setTrainingId(event.target.value)}
          >
            {trainings.map((training) => (
              <option key={training.id} value={training.id}>
                {training.name}
              </option>
            ))}
          </Select>
        </div>

        <Button type="submit" className="mt-4" disabled={submitting}>
          {submitting ? 'Verilir…' : 'Sertifikat ver'}
        </Button>
      </form>

      <div className="mt-8">
        <h3 className="font-heading text-base font-bold text-brand-navy">
          Verilmiş sertifikatlar ({issued.length})
        </h3>
        {issued.length > 0 && (
          <div className="mt-3">
            <Input name="certificateSearch" label="Axtar" value={query}
              onChange={(event) => setQuery(event.target.value)} placeholder="Ad, e-poçt, kod və ya təlim" />
          </div>
        )}

        <div className="mt-3">
          {visible.length === 0 ? (
            <EmptyState title={issued.length === 0 ? 'Hələ sertifikat verilməyib' : 'Tapılmadı'} />
          ) : (
            <ul className="card !p-0">
              {visible.map((certificate) => (
                <li
                  key={certificate.id}
                  className="border-b border-brand-borderLight px-5 py-4 last:border-b-0"
                >
                  <p className="font-heading text-[15px] font-bold text-brand-navy">
                    {certificate.code}
                  </p>
                  <p className="mt-1 text-sm text-brand-ink">
                    {certificate.holderName} · {KIND[certificate.kind]}: {certificate.title}
                  </p>
                  <p className="mt-0.5 text-xs text-brand-faint">
                    {[formatDate(certificate.issuedAt), certificate.holderEmail].filter(Boolean).join(' · ')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <CertificateDownloadLinks code={certificate.code} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
