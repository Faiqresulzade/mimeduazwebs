import { api } from './client';
import type {
  AiQuota,
  KsqAiClassResults,
  KsqAiCriteriaResult,
  KsqAiGradeResult,
  KsqAiKeyResult,
  KsqAiStandardsResult,
  KsqOpenQuestion,
  KsqProfile,
  KsqResult,
  KsqResultList,
  KsqScanResult,
  KsqTest,
  SaveKsqResultRequest,
  SaveKsqTestRequest,
} from '../types';

/** AI sualları həll edəndə 1–2 dəqiqə çəkə bilər. */
const AI_TIMEOUT = 190_000;

function fit<T>(list: T[] | null | undefined, length: number, fill: () => T): T[] {
  const result = (list ?? []).slice(0, length);
  while (result.length < length) result.push(fill());
  return result;
}

/** Köhnə backend yeni sahələri qaytarmasa belə komponentlər indekslə işləyə bilsin. */
function normalizeTest(test: KsqTest): KsqTest {
  const closed = test.closedPoints.length;
  const open = test.openPoints.length;
  return {
    ...test,
    closedStandards: fit(test.closedStandards, closed, () => ''),
    openStandards: fit(test.openStandards, open, () => ''),
    openQuestions: fit<KsqOpenQuestion>(test.openQuestions, open, () => ({ sual: '', meyar: '', cavab: '' })),
    fenn: test.fenn ?? '',
    ksqNo: test.ksqNo ?? '',
  };
}

function imagesForm(images: Blob[]) {
  const form = new FormData();
  images.forEach((image, i) => form.append('images', image, `sekil-${i + 1}.jpg`));
  return form;
}

export const ksqApi = {
  async tests() {
    const { data } = await api.get<KsqTest[]>('/ksq/tests');
    return data.map(normalizeTest);
  },

  async createTest(payload: SaveKsqTestRequest) {
    const { data } = await api.post<KsqTest>('/ksq/tests', payload);
    return normalizeTest(data);
  },

  async updateTest(id: string, payload: SaveKsqTestRequest) {
    const { data } = await api.put<KsqTest>(`/ksq/tests/${id}`, payload);
    return normalizeTest(data);
  },

  /** Testin bütün nəticələri də silinir. */
  async deleteTest(id: string) {
    await api.delete(`/ksq/tests/${id}`);
  },

  async results(params: { testId?: string; sinif?: string } = {}) {
    const { data } = await api.get<KsqResultList>('/ksq/results', { params });
    return data;
  },

  /** Bal serverdə açara görə yenidən hesablanır. */
  async saveResult(payload: SaveKsqResultRequest) {
    const { data } = await api.post<KsqResult>('/ksq/results', payload);
    return data;
  },

  /** Hamısı ya saxlanır, ya heç biri. */
  async saveResults(items: SaveKsqResultRequest[]) {
    const { data } = await api.post<KsqResult[]>('/ksq/results/bulk', { items });
    return data;
  },

  async deleteResult(id: string) {
    await api.delete(`/ksq/results/${id}`);
  },

  /** Testin sinif yazılmamış nəticələrini sinfə aid edir. */
  async assignClass(testId: string, sinif: string) {
    const { data } = await api.post<{ updated: number }>('/ksq/results/assign-class', { testId, sinif });
    return data.updated;
  },

  async profile() {
    const { data } = await api.get<KsqProfile>('/ksq/profile');
    return data;
  },

  async saveProfile(profile: KsqProfile) {
    const { data } = await api.put<KsqProfile>('/ksq/profile', profile);
    return data;
  },

  /** Şəkil yalnız oxunur, serverdə saxlanmır. */
  async scan(image: Blob, closedCount: number, openCount: number) {
    const form = new FormData();
    form.append('image', image, 'kart.jpg');
    form.append('closedCount', String(closedCount));
    form.append('openCount', String(openCount));
    const { data } = await api.post<KsqScanResult>('/ksq/scan', form, { timeout: 90_000 });
    return data;
  },

  /* ---------- AI köməkçiləri (şəkillər saxlanmır) ---------- */

  /** Müəllimin AI limitləri (hər funksiya üzrə qalan say). */
  async quota() {
    const { data } = await api.get<AiQuota>('/ksq/ai/quota');
    return data;
  },

  /** `extract` — sənəddəki açarı oxu; `solve` — sualları həll et. `text` — Word faylının mətni. */
  async aiKey(mode: 'extract' | 'solve', images: Blob[], text?: string) {
    const form = imagesForm(images);
    form.append('mode', mode);
    if (text) form.append('text', text);
    const { data } = await api.post<KsqAiKeyResult>('/ksq/ai/key', form, { timeout: AI_TIMEOUT });
    return data;
  },

  async aiCriteria(images: Blob[], questionNo: number, maxPoints: number) {
    const form = imagesForm(images);
    form.append('questionNo', String(questionNo));
    form.append('maxPoints', String(maxPoints));
    const { data } = await api.post<KsqAiCriteriaResult>('/ksq/ai/criteria', form, { timeout: AI_TIMEOUT });
    return data;
  },

  async aiGrade(
    images: Blob[],
    input: { questionNo: number; maxPoints: number; sual: string; meyar: string; cavab: string },
  ) {
    const form = imagesForm(images);
    form.append('questionNo', String(input.questionNo));
    form.append('maxPoints', String(input.maxPoints));
    form.append('meyar', input.meyar);
    if (input.sual.trim()) form.append('sual', input.sual);
    if (input.cavab.trim()) form.append('cavab', input.cavab);
    const { data } = await api.post<KsqAiGradeResult>('/ksq/ai/grade', form, { timeout: AI_TIMEOUT });
    return data;
  },

  /** Müəllimin özü yoxladığı sinif siyahısını oxuyur (heç nə saxlanmır). */
  async aiClassResults(images: Blob[], closedCount: number, openCount: number) {
    const form = imagesForm(images);
    form.append('closedCount', String(closedCount));
    form.append('openCount', String(openCount));
    const { data } = await api.post<KsqAiClassResults>('/ksq/ai/class-results', form, { timeout: AI_TIMEOUT });
    return data;
  },

  async aiStandards(images: Blob[], text?: string) {
    const form = imagesForm(images);
    if (text) form.append('text', text);
    const { data } = await api.post<KsqAiStandardsResult>('/ksq/ai/standards', form, { timeout: AI_TIMEOUT });
    return data;
  },
};
