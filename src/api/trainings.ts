import { api } from './client';
import { compressPoster } from '../lib/posterImage';
import type {
  AddEnrollmentsResult,
  CreateTrainingRequest,
  ExamImport,
  LessonProgress,
  MyTraining,
  SaveLessonsRequest,
  Training,
  TrainingDetail,
  TrainingCartInterest,
  TrainingEnrollment,
  TrainingLessons,
  UpdateTrainingRequest,
} from '../types';

export const trainingsApi = {
  async list() {
    const { data } = await api.get<Training[]>('/trainings');
    return data;
  },

  async get(id: string) {
    const { data } = await api.get<TrainingDetail>(`/trainings/${id}`);
    return data;
  },

  async mine() {
    const { data } = await api.get<MyTraining[]>('/trainings/mine');
    return data;
  },

  async create(payload: CreateTrainingRequest) {
    const { data } = await api.post<TrainingDetail>('/trainings', payload);
    return data;
  },

  /**
   * Adı, təsviri və posterə görə AI proqram maddələri təklif edir (heç nə saxlamır). Yalnız Admin.
   */
  async suggestSyllabus(
    input: { name: string; description: string; format?: string; metaLabel?: string; durationHours?: number },
    poster?: Blob | null,
  ) {
    const form = new FormData();
    form.append('name', input.name);
    form.append('description', input.description);
    if (input.format) form.append('format', input.format);
    if (input.metaLabel) form.append('metaLabel', input.metaLabel);
    if (input.durationHours) form.append('durationHours', String(input.durationHours));
    if (poster) form.append('poster', poster, 'poster.jpg');
    const { data } = await api.post<{ items: string[]; qeyd: string | null }>('/trainings/ai/syllabus', form, {
      timeout: 120_000,
    });
    return data;
  },

  async update(id: string, payload: UpdateTrainingRequest) {
    const { data } = await api.put<TrainingDetail>(`/trainings/${id}`, payload);
    return data;
  },

  /** Poster şəkli (jpg, png, webp; maks. 5 MB). Köhnə poster əvəz olunur. */
  async uploadPoster(id: string, file: File) {
    const form = new FormData();
    form.append('file', await compressPoster(file));
    const { data } = await api.post<TrainingDetail>(`/trainings/${id}/poster`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  /** Admin baxıb: posterdə köhnə tarix yoxdur. */
  async keepPoster(id: string) {
    const { data } = await api.post<TrainingDetail>(`/trainings/${id}/poster/keep`);
    return data;
  },

  async removePoster(id: string) {
    const { data } = await api.delete<TrainingDetail>(`/trainings/${id}/poster`);
    return data;
  },

  /** Qeydiyyatı olan təlim silinmir — backend 409 qaytarır. */
  async remove(id: string) {
    await api.delete(`/trainings/${id}`);
  },

  /** Keçirilmiş təlimi arxivə çıxarır: kataloqda görünmür, alınmır; yazılanlarda qalır. Yalnız Admin. */
  async archive(id: string) {
    const { data } = await api.post<TrainingDetail>(`/trainings/${id}/archive`);
    return data;
  },

  async unarchive(id: string) {
    const { data } = await api.delete<TrainingDetail>(`/trainings/${id}/archive`);
    return data;
  },

  /** Bir daha keçirilməyəcək təlimi videoyazı kimi satışda saxlayır. Yalnız Admin. */
  async publishRecording(id: string, videoUrl: string, price: number) {
    const { data } = await api.post<TrainingDetail>(`/trainings/${id}/recording`, { videoUrl, price });
    return data;
  },

  /** Yekun imtahan üçün 15 sual: proqramdan və istəyə bağlı materialdan (heç nə saxlamır). Yalnız Admin. */
  async suggestExam(id: string, images: Blob[], text?: string) {
    const form = new FormData();
    images.forEach((image, index) => form.append('images', image, `sehife-${index + 1}.jpg`));
    if (text) form.append('text', text);
    const { data } = await api.post<ExamImport>(`/trainings/${id}/ai/exam`, form, { timeout: 200_000 });
    return data;
  },

  /** Təlimə yazılanlar. Yalnız Admin. */
  async enrollments(id: string) {
    const { data } = await api.get<TrainingEnrollment[]>(`/trainings/${id}/enrollments`);
    return data;
  },

  /** Ödənişi saytdan kənar edən müəllimləri e-poçtla yazır. Yalnız Admin. */
  async addEnrollments(id: string, emails: string[]) {
    const { data } = await api.post<AddEnrollmentsResult>(`/trainings/${id}/enrollments`, { emails });
    return data;
  },

  /** Səbətə atıb hələ almayanlar. Yalnız Admin. */
  async cartInterest(id: string) {
    const { data } = await api.get<TrainingCartInterest[]>(`/trainings/${id}/cart-interest`);
    return data;
  },

  /** Drive videolarına baxacağı Gmail. Dəyişəndə giriş yenidən verilir. */
  async setDriveEmail(id: string, email: string) {
    const { data } = await api.put<TrainingLessons>(`/trainings/${id}/drive-email`, { email });
    return data;
  },

  /** Admin videonu Drive-da paylaşıb (və ya girişi geri alıb). */
  async setDriveAccess(id: string, enrollmentId: string, granted: boolean) {
    const url = `/trainings/${id}/enrollments/${enrollmentId}/drive-access`;
    await (granted ? api.post(url) : api.delete(url));
  },

  /** Bir qeydiyyatı silir (məs. sınaq qeydiyyatı). Yalnız Admin. */
  async removeEnrollment(id: string, enrollmentId: string) {
    await api.delete(`/trainings/${id}/enrollments/${enrollmentId}`);
  },

  /** Yalnız təlimə yazılanlar üçün — başqasına 403. */
  async lessons(trainingId: string) {
    const { data } = await api.get<TrainingLessons>(`/trainings/${trainingId}/lessons`);
    return data;
  },

  /** İdempotentdir — eyni dərsi təkrar göndərmək faizi artırmır. */
  async completeLesson(trainingId: string, lessonId: string) {
    const { data } = await api.post<LessonProgress>(
      `/trainings/${trainingId}/lessons/${lessonId}/complete`,
    );
    return data;
  },

  async uncompleteLesson(trainingId: string, lessonId: string) {
    const { data } = await api.delete<LessonProgress>(
      `/trainings/${trainingId}/lessons/${lessonId}/complete`,
    );
    return data;
  },

  async saveLessons(trainingId: string, payload: SaveLessonsRequest) {
    const { data } = await api.post<TrainingLessons>(
      `/trainings/${trainingId}/lessons`,
      payload,
    );
    return data;
  },
};
