// Bütün tiplər backend-in real cavablarına (API_FRONTEND.md) uyğun yazılıb.
// Enum-lar JSON-da mətn kimi gəlir.

export type ResourceType =
  | 'WorkSheet'
  | 'Presentation'
  | 'Test'
  | 'MethodGuide'
  | 'Video'
  | 'ExternalLink';

/** Fayl yüklənən tiplər — `POST /resources` (multipart). */
export type FileResourceType = 'WorkSheet' | 'Presentation' | 'Test' | 'MethodGuide';
/** Link saxlanan tiplər — `POST /resources/link` (JSON). */
export type LinkResourceType = 'Video' | 'ExternalLink';
export type ResourceStatus = 'Pending' | 'Approved' | 'Rejected';
export type TrainingFormat = 'Live' | 'Online' | 'Video' | 'Hybrid';
export type ItemType = 'Resource' | 'Training' | 'Exam' | 'Folder' | 'Book';
export type UserRole = 'Student' | 'Teacher' | 'Admin';
export type AccountType = 'Student' | 'Teacher';
export type EnrollmentStatus = 'InProgress' | 'Completed';

/* ---------- Auth ---------- */

export interface User {
  id: string;
  fullName: string;
  email: string;
  subject: string | null;
  roles: UserRole[];
  /** Yalnız Teacher/Admin resurs yükləyə bilir — şagird `POST /resources`-dan 403 alır. */
  canPublishResources: boolean;
  createdAt: string;
  /** +994... formatında. null — hələ yazılmayıb. */
  phoneNumber?: string | null;
  /** Məktəb şagirdi hesabı: təlim, qovluq və fayl materialları bağlıdır. */
  isPupil?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
  subject?: string;
  /** Göndərilməsə backend `Student` yaradır. */
  accountType?: AccountType;
  /** İstifadə şərtləri və məxfilik siyasəti ilə razılıq — məcburi. */
  acceptTerms: boolean;
  /** Müəllimin əlaqə nömrəsi — müəllim üçün məcburi, şagirddən istənilmir. */
  phone?: string;
}

/** Google ilə giriş: yeni istifadəçidə hesab növü sonradan göndərilir. */
export interface GoogleLoginRequest {
  idToken: string;
  accountType?: AccountType;
  /** Yeni hesab yaradılanda məcburi (hesab növü ekranındakı checkbox). */
  acceptTerms?: boolean;
  phone?: string;
}

export interface GoogleLoginResponse {
  requiresAccountType: boolean;
  auth: AuthResponse | null;
  email: string | null;
  fullName: string | null;
}

export interface BecomeAuthorRequest {
  subject?: string;
}

/* ---------- Resources ---------- */

export interface Resource {
  id: string;
  name: string;
  subject: string;
  grade: number;
  type: ResourceType;
  authorId: string;
  authorName: string;
  downloads: number;
  isPaid: boolean;
  price: number;
  status: ResourceStatus;
  hasQuiz: boolean;
  /** Video / ExternalLink olduqda true — fayl yox, link saxlanılır. */
  isLinkBased: boolean;
  isPurchased: boolean;
  /** Pulsuzdur VƏ YA alınıb VƏ YA sizinkidir — "Səbətə at" bunun tərsinə görə göstərilir. */
  canAccess: boolean;
  createdAt: string;
  approvedAt: string | null;
  /** Müəllifin ixtisası təsdiqlənib. Köhnə backend göndərmirsə undefined. */
  authorVerified?: boolean;
  /** Şagird hesablarına açıqdır (yalnız pulsuz video/link). */
  visibleToStudents?: boolean;
}

export interface ResourceDetail extends Resource {
  authorSubject: string | null;
  rejectionReason: string | null;
  quizId: string | null;
  originalFileName: string | null;
  /**
   * Pulsuz video/linkdə dolu gəlir — dərhal embed edilə bilər.
   * Ödənişli video satın alınmayıbsa `null` (link gizlədilir).
   */
  externalUrl: string | null;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface ResourceQuery {
  subject?: string;
  grade?: number;
  type?: ResourceType;
  status?: ResourceStatus;
  isPaid?: boolean;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface DownloadResult {
  resourceId: string;
  fileName: string;
  /** Fayl yolu VƏ YA xarici link — `isExternal`-a görə fərqli emal olunur. */
  downloadUrl: string;
  isExternal: boolean;
  downloads: number;
}

export interface UploadLinkRequest {
  name: string;
  subject: string;
  grade: number;
  type: LinkResourceType;
  externalUrl: string;
  /** Şagird hesabları da görsün. */
  visibleToStudents: boolean;
}

export interface AuthorProfile {
  id: string;
  fullName: string;
  subject: string | null;
  resourceCount: number;
  totalDownloads: number;
  resources: Resource[];
  isVerified?: boolean;
}

/* ---------- Bildirişlər ---------- */

export interface UserNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  /** Saytdaxili ünvan. */
  link: string | null;
  createdAt: string;
  isRead: boolean;
}

export interface SellerStatus {
  userId: string;
  requestedAt: string | null;
  seenAt: string | null;
  verification: TeacherVerificationStatus | null;
}

/* ---------- Müəllim təsdiqi ---------- */

export type TeacherVerificationStatus = 'Pending' | 'Approved' | 'Rejected';
export type TeacherDocumentType = 'Diploma' | 'Certificate' | 'Employment';

export interface TeacherVerification {
  id: string;
  fullName: string;
  subject: string;
  /** null — hələ işləmir. */
  school: string | null;
  note: string | null;
  documentType: TeacherDocumentType;
  status: TeacherVerificationStatus;
  rejectionReason: string | null;
  createdAt: string;
  decidedAt: string | null;
  /** Müraciətdəki fənn + adminin əlavə etdikləri. */
  subjects: string[];
  /** null — video zəng hələ olmayıb, müəllim qovluğu bağlıdır. */
  videoCheckedAt: string | null;
}

export interface AdminTeacherVerification extends TeacherVerification {
  userId: string;
  accountName: string;
  accountEmail: string;
  phone: string | null;
  hasDocument: boolean;
}

/* ---------- Trainings ---------- */

export interface Training {
  id: string;
  name: string;
  format: TrainingFormat;
  description: string;
  price: number;
  durationHours: number;
  metaLabel: string;
  seatLimit: number | null;
  seatsTaken: number;
  seatsLeft: number | null;
  lessonCount: number;
  createdAt: string;
  /** API-yə nisbi poster ünvanı (/uploads/trainings/...). Yoxdursa null. */
  posterUrl: string | null;
  /** Arxivdədir (keçirilib) — kataloqda göstərilmir, alınmır. Köhnə backend göndərmirsə undefined. */
  isArchived?: boolean;
  /** Təlimin günləri (yyyy-MM-dd). Göstərilməyibsə null/undefined. */
  startDate?: string | null;
  endDate?: string | null;
  /** Yekun imtahanı varsa — sertifikat imtahandan keçənə verilir. */
  examId?: string | null;
  /** Posterdə köhnə tarix qalıb. */
  posterOutdated?: boolean;
  /** Drive girişi gözləyənlər (yalnız admin). */
  drivePending?: number;
}

export interface SyllabusItem {
  id: string;
  orderIndex: number;
  text: string;
}

export interface TrainingDetail extends Training {
  syllabus: SyllabusItem[];
  /** Yalnız token göndərilibsə mənalıdır — anonim sorğuda həmişə false. */
  isEnrolled: boolean;
}

export interface CreateTrainingRequest {
  name: string;
  format: TrainingFormat;
  description: string;
  price: number;
  durationHours: number;
  metaLabel: string;
  seatLimit: number | null;
  startDate: string | null;
  endDate: string | null;
  syllabus: string[];
  lessons?: LessonInput[];
}

export interface UpdateTrainingRequest {
  name: string;
  format: TrainingFormat;
  description: string;
  price: number;
  durationHours: number;
  metaLabel: string;
  /** Mövcud qeydiyyat sayından aşağı ola bilməz (400). */
  seatLimit: number | null;
  startDate: string | null;
  endDate: string | null;
  /** Göndərilsə tam əvəz olunur, `null` buraxılsa toxunulmur. */
  syllabus: string[] | null;
}

export interface MyTraining {
  enrollmentId: string;
  trainingId: string;
  name: string;
  format: TrainingFormat;
  metaLabel: string;
  durationHours: number;
  progressPercent: number;
  status: EnrollmentStatus;
  enrolledAt: string;
  certificateCode: string | null;
  completedLessonCount: number;
  totalLessonCount: number;
  completedAt: string | null;
  examId?: string | null;
}

/* ---------- Training lessons ---------- */

export interface TrainingLesson {
  id: string;
  orderIndex: number;
  title: string;
  description: string;
  /** Yalnız təlimə yazılmış istifadəçiyə qaytarılır. */
  videoUrl: string | null;
  durationMinutes: number | null;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface TrainingLessons {
  trainingId: string;
  trainingName: string;
  lessons: TrainingLesson[];
  completedLessonCount: number;
  totalLessonCount: number;
  progressPercent: number;
  status: EnrollmentStatus;
  certificateCode: string | null;
  exam?: TrainingExam | null;
  /** Videolar Drive-dadırsa: baxacağı Gmail və admin girişi veribmi. */
  drive?: { email: string | null; granted: boolean } | null;
}

/** Təlimin yekun imtahanı — yazılmış müəllimin vəziyyəti ilə. */
export interface TrainingExam {
  examId: string;
  questionCount: number;
  durationMinutes: number;
  passPercent: number;
  /** Hələ bağlıdırsa səbəb. */
  lockedReason: string | null;
  attemptId: string | null;
  inProgress: boolean;
  passed: boolean;
  scorePercent: number | null;
  /** Keçməyibsə yenidən verə biləcəyi an. */
  retryAt: string | null;
}

export interface LessonProgress {
  trainingId: string;
  lessonId: string;
  isCompleted: boolean;
  completedLessonCount: number;
  totalLessonCount: number;
  progressPercent: number;
  status: EnrollmentStatus;
  /** Yalnız 100%-ə çatanda dolur. */
  certificateCode: string | null;
}

export interface LessonInput {
  /** `replace` rejimində mövcud dərs — baxanların işarəsi itmir. */
  id?: string;
  title: string;
  description: string;
  videoUrl?: string;
  durationMinutes?: number;
}

export interface SaveLessonsRequest {
  mode: 'append' | 'replace';
  lessons: LessonInput[];
}

/* ---------- Müəllim qovluqları ---------- */

/** Müəllim qovluğuna qoşulmaq hüququ: diplom + video zəng + müvafiq fənn. */
export type FolderEligibility = 'Ok' | 'NotSubmitted' | 'Pending' | 'Rejected' | 'WrongSubject' | 'VideoCallNeeded';

export interface TeacherFolder {
  id: string;
  name: string;
  subject: string;
  description: string;
  contents: string[];
  price: number;
  durationDays: number;
  /** Heç almayıbsa null; keçmiş tarix — giriş bitib. */
  myAccessUntil: string | null;
  hasAccess: boolean;
  posterUrl: string | null;
  guideVideoUrl: string | null;
  /** Aşağıdakılar yalnız girişi aktiv olana gəlir. */
  driveUrl: string | null;
  contactPhone: string | null;
  /** null — Gmail hələ yazılmayıb. */
  driveEmail: string | null;
  /** null — daxil olmayıb. */
  eligibility: FolderEligibility | null;
  rejectionReason: string | null;
  mySubjects: string[];
}

export interface SaveFolderRequest {
  name: string;
  subject: string;
  description: string;
  contents: string[];
  price: number;
  durationDays: number;
  driveUrl: string | null;
  contactPhone: string | null;
  guideVideoUrl: string | null;
  isPublished: boolean;
}

export interface AdminFolder extends SaveFolderRequest {
  id: string;
  posterUrl: string | null;
  activeMembers: number;
  inCarts: number;
}

export interface FolderMember {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string | null;
  driveEmail: string | null;
  phone: string | null;
  expiresAt: string;
  isActive: boolean;
  eligibility: FolderEligibility;
}

export interface FolderMembers {
  members: FolderMember[];
  inCarts: {
    userId: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    addedAt: string;
    eligibility: FolderEligibility;
  }[];
}

/** Qovluğun saytdakı sənədləri (Drive-dan güzgü). */
export interface FolderLibrary {
  available: boolean;
  message: string | null;
  path: { id: string; name: string }[];
  items: FolderLibraryItem[];
}

export interface FolderLibraryItem {
  id: string;
  name: string;
  isFolder: boolean;
  /** "pdf" | "docx" | "xlsx" | "pptx"; boşdursa fayl saytdan verilmir. */
  formats: string[];
  size: number | null;
  modifiedAt: string | null;
}

/** Admin: Drive bağlantısının vəziyyəti və hər qovluğun oxunub-oxunmadığı. */
export interface FolderLibraryStatus {
  configured: boolean;
  serviceAccountEmail: string | null;
  problem?: string | null;
  folders?: { folderId: string; name: string; ok: boolean; message: string }[];
}

export interface TraceResult {
  found: boolean;
  code: string | null;
  where: string | null;
  userId: string | null;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  folders: string[];
  message: string;
}

/* ---------- Cart & orders ---------- */

/* ---------- Kitablar ---------- */

export interface SaveBookRequest {
  title: string;
  subject: string;
  description: string;
  contents: string[];
  /** Çatdırılma daxil. */
  price: number;
  isPublished: boolean;
}

export interface Book extends SaveBookRequest {
  id: string;
  coverUrl: string | null;
}

export interface Shipping {
  name: string;
  phone: string;
  region: string;
  address: string;
  postalCode: string;
}

export interface BookOrder {
  id: string;
  code: string;
  paidAt: string | null;
  books: OrderItem[];
  shipping: Omit<Shipping, 'postalCode'> & { postalCode: string | null };
  shippedAt: string | null;
  trackingCode: string | null;
}

export interface CartItem {
  id: string;
  itemType: ItemType;
  itemId: string;
  name: string;
  /** Sətrin cəmi (say nəzərə alınmaqla). */
  price: number;
  addedAt: string;
  /** Yalnız kitabda 1-dən çox ola bilər. */
  quantity?: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  total: number;
}

export interface OrderItem {
  id: string;
  itemType: ItemType;
  itemId: string;
  name: string;
  price: number;
}

/** Pending — bank təsdiqi gözlənilir; giriş yalnız Paid-də açılır. */
export type OrderStatus = 'Pending' | 'Paid' | 'Cancelled' | 'Refunded' | 'Failed';

export interface Order {
  id: string;
  code: string;
  customerName: string | null;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderItem[];
  /** Qəbz: bankın qaytardığı məlumat (kart nömrəsi yalnız maskalı). */
  paidAt: string | null;
  cardMask: string | null;
  rrn: string | null;
  approvalCode: string | null;
  paymentResult: string | null;
  /** Bankdan keçməyən sınaq sifarişi — admin silə bilər. */
  isDemo?: boolean;
  shipping?: BookOrder['shipping'] | null;
  shippedAt?: string | null;
  trackingCode?: string | null;
}

export interface CheckoutRequest {
  /** İstifadə şərtləri, geri qaytarma və xidmətin təqdimi ilə razılıq — ödənişli səbətdə məcburi. */
  acceptTerms: boolean;
  /** 3-D Secure 2 üçün brauzer məlumatı (Base64 JSON). */
  clientInfo?: string;
  /** Səbətdə kitab varsa məcburidir. */
  shipping?: Shipping;
}

/** Bank səhifəsinə avtomatik POST ediləcək form. */
export interface PaymentRedirect {
  url: string;
  fields: Record<string, string>;
}

export interface CheckoutResponse {
  order: Order;
  /** Pulsuz səbətdə null — sifariş dərhal tamamlanıb. */
  payment: PaymentRedirect | null;
}

export interface PaymentConfig {
  enabled: boolean;
  currency: string;
  termsVersion: string;
}

/* ---------- Müəllif qazancı və ödənişlər ---------- */

export type PayoutStatus = 'Requested' | 'Paid' | 'Rejected';

export interface Payout {
  id: string;
  amount: number;
  ibanMasked: string;
  accountHolder: string;
  status: PayoutStatus;
  adminNote: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface AdminPayout {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  amount: number;
  iban: string;
  accountHolder: string;
  fin: string;
  status: PayoutStatus;
  adminNote: string | null;
  createdAt: string;
  processedAt: string | null;
}

export interface EarningItem {
  itemType: ItemType;
  itemId: string;
  name: string;
  unitsSold: number;
  gross: number;
  net: number;
}

export interface Earnings {
  gross: number;
  commission: number;
  net: number;
  paidOut: number;
  pendingPayout: number;
  available: number;
  minimumPayout: number;
  items: EarningItem[];
  payouts: Payout[];
}

export interface CreatePayoutRequest {
  iban: string;
  accountHolder: string;
  fin: string;
}

/* ---------- Quiz ---------- */

export interface QuizMeta {
  id: string;
  resourceId: string;
  resourceName: string;
  passPercent: number;
  questionCount: number;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  orderIndex: number;
  questionText: string;
  options: string[];
  // correctOptionIndex FRONTEND-Ə HEÇ VAXT GÖNDƏRİLMİR
}

export interface QuizAnswer {
  questionId: string;
  selectedIndex: number;
}

export interface QuizSubmitResult {
  attemptId: string;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  passPercent: number;
  passed: boolean;
  certificateCode: string | null;
}

export interface SaveQuizRequest {
  passPercent: number;
  mode: 'append' | 'replace';
  questions: {
    questionText: string;
    options: string[];
    correctOptionIndex: number;
  }[];
}

/* ---------- Certificates ---------- */

export interface Certificate {
  id: string;
  code: string;
  holderName: string;
  description: string;
  trainingId: string | null;
  trainingName: string | null;
  issuedAt: string;
}

export interface CertificateVerifyResult {
  isValid: boolean;
  code: string;
  holderName: string | null;
  description: string | null;
  issuedAt: string | null;
}

/** Admin siyahısı. */
export interface AdminCertificate {
  id: string;
  code: string;
  holderName: string;
  holderEmail: string | null;
  kind: 'Training' | 'Exam' | 'Resource';
  title: string;
  issuedAt: string;
}

/** Möhür və imza yüklənibmi — şəkillərin özü API ilə qaytarılmır. */
export interface CertificateSeal {
  hasStamp: boolean;
  hasSignature: boolean;
}

export interface TrainingCertificateText {
  trainingId: string;
  /** null — hazır mətn yazılır. */
  text: string | null;
  defaultText: string;
  hasExam: boolean;
}

/* ---------- Admin ---------- */

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  subject: string | null;
  roles: string[];
  resourceCount: number;
  approvedResourceCount: number;
  totalDownloads: number;
  enrollmentCount: number;
  certificateCount: number;
  createdAt: string;
  isPupil?: boolean;
  /** Adi sınaqlarını sata bilir; istəyibsə tarixi; diplomu təsdiqlənib. */
  examSalesAllowed?: boolean;
  examSalesRequestedAt?: string | null;
  isVerified?: boolean;
  phoneNumber?: string | null;
}

export interface SalesSummary {
  gmv: number;
  commissionTotal: number;
  authorPayoutTotal: number;
  orderCount: number;
  itemCount: number;
  resourceRevenue: number;
  trainingRevenue: number;
  commissionPercent: number;
}

/* ---------- Sınaqlar (imtahan modulu) ---------- */

export type ExamAttemptStatus = 'InProgress' | 'Submitted' | 'Expired';

export interface Exam {
  id: string;
  name: string;
  subject: string;
  grade: number | null;
  authorId: string;
  authorName: string;
  durationMinutes: number;
  passPercent: number;
  isPaid: boolean;
  price: number;
  status: ResourceStatus;
  sectionCount: number;
  questionCount: number;
  attemptCount: number;
  isPurchased: boolean;
  /** false → "Səbətə at", true → "Sınağa başla". */
  canAccess: boolean;
  createdAt: string;
  approvedAt: string | null;
  /** Yalnız müəllimin sinfi üçün — kataloqda və moderasiyada yoxdur. */
  isPrivate?: boolean;
  /** DİM sınağıdırsa ümumi ən yüksək bal; `isGraduation` — buraxılış, yoxsa qəbul bloku. */
  dimMax?: number | null;
  isGraduation?: boolean;
  rejectionReason?: string | null;
  /** Təlimin yekun imtahanıdırsa təlimin id-si. */
  trainingId?: string | null;
}

export interface ExamSectionSummary {
  id: string;
  orderIndex: number;
  subject: string;
  questionCount: number;
  dimMax?: number | null;
  isGraduation?: boolean;
}

export interface ExamDetail extends Exam {
  description: string;
  rejectionReason: string | null;
  sections: ExamSectionSummary[];
  /** Doludursa istifadəçi sınağa başlayıb — statusa görə "Davam et"/"Nəticəyə bax". */
  myAttempt: ExamAttemptSummary | null;
  authorVerified?: boolean;
}

/** Sualın tipi (DİM formatı). `Written`-dən başqa hamısını sistem yoxlayır; `Written`-ə balı müəllim verir. */
export type ExamQuestionKind = 'Closed' | 'Number' | 'Choice' | 'Match' | 'Written';
/** Cavabı kodla yazılan və sistemin yoxladığı tiplər. */
export type OpenQuestionKind = Exclude<ExamQuestionKind, 'Closed' | 'Written'>;

export interface OpenQuestionFields {
  kind?: ExamQuestionKind;
  correctAnswer?: string | null;
  /** Müəllimin yazdığı nümunə; boşdursa tipin hazır nümunəsi göstərilir. */
  answerHint?: string | null;
  /** Yalnız «Seçim»: ardıcıllıq vacibdir. */
  orderMatters?: boolean;
  /** Sualın balı; müəllim bal təyin etməyibsə 1. */
  points?: number;
}

export interface ExamQuestionInput extends OpenQuestionFields {
  questionText: string;
  /** `POST /exams/{id}/images` cavabındakı dəyər. Sual ya mətn, ya şəkil ehtiva etməlidir. */
  imagePath?: string | null;
  options: string[];
  correctOptionIndex: number;
}

export interface ExamSectionInput {
  subject: string;
  /** DİM qəbul sınağı: 100 və ya 150; adi sınaqda null. */
  dimMax?: number | null;
  isGraduation?: boolean;
  questions: ExamQuestionInput[];
}

export interface CreateExamRequest {
  name: string;
  description: string;
  subject: string;
  grade: number | null;
  durationMinutes: number;
  passPercent: number;
  isPaid: boolean;
  price: number;
  isPrivate: boolean;
  /** Təlimin yekun imtahanı (yalnız admin). */
  trainingId?: string;
  sections: ExamSectionInput[];
}

/** Meta yeniləmə — suallara toxunmur. */
export type UpdateExamRequest = Omit<CreateExamRequest, 'sections' | 'trainingId'>;

export interface SaveExamSectionsRequest {
  sections: ExamSectionInput[];
}

export interface ExamImageUploadResult {
  imagePath: string;
  /** Göstərmək üçün: `${API_ORIGIN}${imageUrl}`. */
  imageUrl: string;
}

/* --- Sınağın verilməsi --- */

export interface ExamRunQuestion {
  id: string;
  orderIndex: number;
  questionText: string;
  imageUrl: string | null;
  options: string[];
  // correctOptionIndex BURADA YOXDUR
  kind?: ExamQuestionKind;
  answerHint?: string | null;
  orderMatters?: boolean;
  /** Uyğunluqda sol bəndlər — hərəsi üçün bir xana. */
  matchKeys?: string[] | null;
  maxPoints?: number;
  /** Yazılı cavaba yüklənmiş şəkillər. */
  photos?: string[] | null;
  /** Ortaq mətn (oxu mətni). */
  passage?: string | null;
}

export interface ExamRunSection {
  id: string;
  orderIndex: number;
  subject: string;
  questions: ExamRunQuestion[];
}

export interface ExamRun {
  attemptId: string;
  examId: string;
  examName: string;
  durationMinutes: number;
  startedAt: string;
  expiresAt: string;
  /** SAYĞAC BUNDAN QURULUR — lokal saatdan yox. */
  remainingSeconds: number;
  sections: ExamRunSection[];
  questionCount: number;
  /** DİM qəbul sınağı: 4 səhv 1 düzü aparır. */
  dimMax?: number | null;
  isGraduation?: boolean;
}

export interface ExamAnswer {
  questionId: string;
  /** Cavabsız sual üçün `null` — səhv sayılır. */
  selectedIndex: number | null;
  /** Açıq sualın cavabı. */
  answerText?: string | null;
}

/** Bir cəhdin cavabları: qapalıda variantın yeri, açıqda yazılan mətn. */
export type ExamAnswers = Record<string, number | string>;

export interface ExamResultQuestion {
  questionId: string;
  orderIndex: number;
  questionText: string;
  imageUrl: string | null;
  options: string[];
  correctOptionIndex: number;
  selectedIndex: number | null;
  isCorrect: boolean;
  kind?: ExamQuestionKind;
  answerText?: string | null;
  correctAnswer?: string | null;
  /** Qazanılan bal; null — müəllim hələ yoxlamayıb. */
  points?: number | null;
  maxPoints?: number;
  photos?: string[] | null;
  /** Ortaq mətn (oxu mətni). */
  passage?: string | null;
}

export interface ExamResultSection {
  sectionId: string;
  subject: string;
  correctCount: number;
  questionCount: number;
  scorePercent: number;
  questions: ExamResultQuestion[];
  points?: number;
  maxPoints?: number;
  wrongCount?: number;
  dimMax?: number | null;
  isGraduation?: boolean;
}

export interface ExamResult {
  attemptId: string;
  examId: string;
  examName: string;
  status: Exclude<ExamAttemptStatus, 'InProgress'>;
  scorePercent: number;
  correctCount: number;
  questionCount: number;
  passPercent: number;
  passed: boolean;
  startedAt: string;
  submittedAt: string | null;
  elapsedSeconds: number;
  sections: ExamResultSection[];
  certificateCode: string | null;
  trainingId?: string | null;
  retryAt?: string | null;
  /** 0-dan böyükdürsə bal yekun deyil: müəllim bu qədər yazılı cavabı yoxlamayıb. */
  pendingCount?: number;
  points?: number;
  maxPoints?: number;
  /** DİM sınağında doludur; onda `points` DİM balıdır. */
  dimMax?: number | null;
  isGraduation?: boolean;
  wrongCount?: number;
  /** Kabinet sınağıdırsa həmin kabinet. */
  cabinetId?: string | null;
}

/* --- Müəllim: redaktə, siniflər, nəticələr --- */

export interface ExamSalePermission {
  allowed: boolean;
  requestedAt: string | null;
}

/** Moderator üçün: sualları başqa müəllimlərin sınaqları ilə müqayisə. */
export interface ExamOrigin {
  questionCount: number;
  similar: {
    examId: string;
    name: string;
    authorName: string;
    createdAt: string;
    isPrivate: boolean;
    /** Yoxlanan sınaqdakı sual nömrələri. */
    questions: number[];
  }[];
  reportCount: number;
  sales: ExamSalePermission;
}

export interface ExamReport {
  id: string;
  examId: string;
  examName: string;
  authorName: string;
  reporterName: string;
  reporterEmail: string;
  text: string;
  createdAt: string;
}

export interface ExamContentQuestion extends OpenQuestionFields {
  passage?: string | null;
  questionText: string;
  imagePath: string | null;
  imageUrl: string | null;
  options: string[];
  correctOptionIndex: number;
}

/** Suallar düzgün cavablarla — yalnız müəllif və admin. */
export interface ExamContent {
  id: string;
  name: string;
  description: string;
  subject: string;
  grade: number | null;
  durationMinutes: number;
  passPercent: number;
  isPaid: boolean;
  price: number;
  isPrivate: boolean;
  status: ResourceStatus;
  rejectionReason: string | null;
  attemptCount: number;
  trainingId?: string | null;
  sections: { subject: string; questions: ExamContentQuestion[]; dimMax?: number | null; isGraduation?: boolean }[];
}

export interface ExamClass {
  id: string;
  examId: string;
  name: string;
  code: string;
  isOpen: boolean;
  showAnswers: boolean;
  attemptCount: number;
  createdAt: string;
}

export interface SaveExamClassRequest {
  name: string;
  isOpen: boolean;
  showAnswers: boolean;
}

export interface ExamResultRow {
  id: string;
  name: string;
  /** null — saytdakı hesabı ilə işləyib. */
  classId: string | null;
  className: string | null;
  status: ExamAttemptStatus;
  scorePercent: number;
  correctCount: number;
  questionCount: number;
  passed: boolean;
  startedAt: string;
  submittedAt: string | null;
  elapsedSeconds: number;
  /** Sualların sırası ilə; -1 — cavabsız. Açıq sualda 0 — düz, 1 — səhv. */
  answers: number[];
  /** Açıq suallarda yazılan cavab; açıq sual yoxdursa null. */
  texts?: string[] | null;
  /** Yoxlanmamış yazılı cavabların sayı. */
  pendingCount?: number;
  /** Yazılı sual varsa hər sualdan qazanılan bal (null — yoxlanmayıb). */
  points?: (number | null)[] | null;
  /** DİM sınağında balı. */
  dimScore?: number | null;
  wrongCount?: number;
}

export interface ExamResults {
  examId: string;
  examName: string;
  passPercent: number;
  questionCount: number;
  rows: ExamResultRow[];
  questions: {
    subject: string;
    questionText: string;
    imageUrl: string | null;
    correctOptionIndex: number;
    kind?: ExamQuestionKind;
    correctAnswer?: string | null;
    maxPoints?: number;
  }[];
  classes: ExamClass[];
  dimMax?: number | null;
  isGraduation?: boolean;
}

/* --- Şagird: sinif kodu ilə, hesabsız --- */

export interface ClassExam {
  code: string;
  examName: string;
  subject: string;
  className: string;
  teacherName: string;
  questionCount: number;
  durationMinutes: number;
  isOpen: boolean;
  dimMax?: number | null;
  isGraduation?: boolean;
}

export interface ClassAttempt {
  token: string;
  studentName: string;
  className: string;
  run: ExamRun | null;
  savedAnswers: Record<string, number>;
  savedTexts?: Record<string, string> | null;
  finish: {
    scorePercent: number;
    correctCount: number;
    questionCount: number;
    /** Müəllim icazə veribsə doludur. */
    review: ExamResult | null;
    pendingCount?: number;
    dimScore?: number | null;
    dimMax?: number | null;
    isGraduation?: boolean;
    wrongCount?: number;
  } | null;
}

export interface ExamAttemptSummary {
  id: string;
  examId: string;
  examName: string;
  status: ExamAttemptStatus;
  scorePercent: number;
  correctCount: number;
  questionCount: number;
  passed: boolean;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  certificateCode: string | null;
  pendingCount?: number;
}

export interface ExamQuery {
  subject?: string;
  grade?: number;
  isPaid?: boolean;
  search?: string;
  status?: ResourceStatus;
  page?: number;
  pageSize?: number;
}

/* ---------- Admin icmalı və audit log ---------- */

export interface TrafficStats {
  totalRequests: number;
  requestsLast24Hours: number;
  failedRequests: number;
  clientErrors: number;
  serverErrors: number;
  serverErrorsLast24Hours: number;
  averageDurationMs: number;
  errorRatePercent: number;
}

export interface ContentStats {
  totalUsers: number;
  totalResources: number;
  pendingResources: number;
  pendingVerifications?: number;
  approvedResources: number;
  rejectedResources: number;
  totalDownloads: number;
  blogPosts: number;
  issuedCertificates: number;
}

export interface TrainingStats {
  totalTrainings: number;
  liveTrainings: number;
  onlineTrainings: number;
  videoTrainings: number;
  totalLessons: number;
  totalEnrollments: number;
  completedEnrollments: number;
  soldTrainings: number;
  trainingRevenue: number;
}

export interface DashboardSalesStats {
  gmv: number;
  commissionTotal: number;
  authorPayoutTotal: number;
  paidOrders: number;
  pendingOrders: number;
  soldResources: number;
  resourceRevenue: number;
}

export interface ExamStats {
  totalExams: number;
  pendingExams: number;
  approvedExams: number;
  rejectedExams: number;
  totalQuestions: number;
  totalAttempts: number;
  attemptsInProgress: number;
  passedAttempts: number;
  averageScorePercent: number;
  soldExams: number;
  examRevenue: number;
}

export interface TopError {
  method: string;
  path: string;
  statusCode: number;
  count: number;
  lastOccurredAt: string;
}

export interface TopTraining {
  trainingId: string;
  name: string;
  enrollmentCount: number;
  revenue: number;
}

export interface AdminDashboard {
  traffic: TrafficStats;
  content: ContentStats;
  trainings: TrainingStats;
  sales: DashboardSalesStats;
  exams: ExamStats;
  topErrors: TopError[];
  topTrainings: TopTraining[];
  generatedAt: string;
}

export interface RequestLog {
  id: number;
  traceId: string;
  method: string;
  path: string;
  queryString: string | null;
  statusCode: number;
  durationMs: number;
  userId: string | null;
  userEmail: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  requestContentType: string | null;
  /** Şifrə/token sahələri "***" ilə maskalanıb. */
  requestBody: string | null;
  responseBody: string | null;
  exceptionType: string | null;
  createdAt: string;
}

export interface RequestLogQuery {
  method?: string;
  path?: string;
  statusCode?: number;
  userId?: string;
  onlyErrors?: boolean;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/* ---------- Blog ---------- */

export interface BlogPost {
  id: string;
  title: string;
  tag: string;
  readTime: string;
  excerpt: string;
  createdAt: string;
}

export interface BlogPostDetail extends BlogPost {
  body: string[];
}

export type SaveBlogPostRequest = Omit<BlogPostDetail, 'id' | 'createdAt'>;

/** Ana səhifə göstəriciləri — GET /api/v1/stats (real rəqəmlər). */
export interface PlatformStats {
  resourceCount: number;
  trainingCount: number;
  teacherCount: number;
  totalDownloads: number;
  /** Köhnə backend versiyasında olmaya bilər. */
  certificateCount?: number;
  folderCount?: number;
}

/* ---------- KSQ cavab kartı yoxlaması ---------- */

export type KsqLetter = 'A' | 'B' | 'C' | 'D' | 'E';
export type KsqVariant = 'A' | 'B';

export interface KsqTest {
  id: string;
  name: string;
  closedPoints: number[];
  openPoints: number[];
  keyA: (KsqLetter | null)[];
  keyB: (KsqLetter | null)[];
  createdAt: string;
  updatedAt: string;
  /** Hər qapalı sualın standartı ("1.1.2"); boşdursa "". */
  closedStandards: string[];
  openStandards: string[];
  /** Açıq suallar: mətn, meyar, müəllimin həlli — AI ballama üçün. */
  openQuestions: KsqOpenQuestion[];
  fenn: string;
  ksqNo: string;
}

export interface KsqOpenQuestion {
  sual: string;
  meyar: string;
  cavab: string;
}

export interface SaveKsqTestRequest {
  name: string;
  closedPoints: number[];
  openPoints: number[];
  keyA: (KsqLetter | null)[];
  keyB: (KsqLetter | null)[];
  closedStandards: string[];
  openStandards: string[];
  openQuestions: KsqOpenQuestion[];
  fenn: string;
  ksqNo: string;
}

/** Sahə adları orijinal KSQ alətinin qeyd formatı ilə eynidir. */
export interface KsqResult {
  id: string;
  test: string;
  testId: string;
  sinif: string;
  ad: string;
  variant: KsqVariant;
  kod: string;
  /** Boş siyahı — hazır nəticə: hərflər yoxdur, düz/səhv `sehv`-dən götürülür. */
  cavablar: (KsqLetter | null)[];
  aciq: number[];
  bal: number;
  max: number;
  sehv: number[];
  ts: string;
}

export interface KsqResultList {
  items: KsqResult[];
  classes: string[];
}

export interface SaveKsqResultRequest {
  testId: string;
  sinif: string;
  ad: string;
  variant: KsqVariant;
  kod: string;
  cavablar: (KsqLetter | null)[];
  aciq: (number | null)[];
  /** Hazır nəticə: səhv qapalı sualların nömrələri. Verilibsə `cavablar` boş olmalıdır, açar lazım deyil. */
  sehv?: number[];
}

/** AI-ın kartdan oxuduğu. `aciqCavablar` — açıq suala yazılmış mətn, bal deyil. */
export interface KsqScanResult {
  ad: string | null;
  variant: KsqVariant | null;
  kod: string | null;
  cavablar: (KsqLetter | null)[];
  aciqCavablar: (string | null)[];
  unsure: number[];
  qeyd: string | null;
  /** Şagirdin boş buraxdığı suallar (nömrələr). */
  bos?: number[] | null;
  /** Müəllimin kartda açıq suallara yazdığı bal. */
  aciqBal?: (number | null)[] | null;
  eminlik?: string | null;
}

export interface KsqClassSize {
  sinif: string;
  count: number;
}

/** Təhlil sənədi üçün: məktəb, müəllim, siniflərdə şagird sayı. */
export interface KsqProfile {
  school: string;
  teacher: string;
  classSizes: KsqClassSize[];
}

/* AI köməkçilərinin cavabları (model JSON-u olduğu kimi — hər sahə yoxlanılaraq istifadə olunur). */

export interface KsqAiClosed {
  n: number;
  cavab?: string | null;
  bal?: number | null;
  standart?: string | null;
  eminlik?: string | null;
}

export interface KsqAiOpen {
  n: number;
  bal?: number | null;
  standart?: string | null;
  sual?: string | null;
  meyar?: string | null;
  cavab?: string | null;
}

export interface KsqAiKeyVariant {
  ad?: string | null;
  variant?: string | null;
  qapali?: KsqAiClosed[];
  aciq?: KsqAiOpen[];
}

export interface KsqAiKeyResult {
  variantlar?: KsqAiKeyVariant[];
  qeyd?: string | null;
}

export interface KsqAiCriteriaResult {
  meyar?: string | null;
  sual?: string | null;
  cavab?: string | null;
  cem?: number | null;
  qeyd?: string | null;
}

export interface KsqAiGradeItem {
  meyar?: string;
  bal?: number;
  max?: number;
  izah?: string;
}

export interface KsqAiGradeResult {
  tapildi?: boolean;
  oxunan?: string | null;
  meyarlar?: KsqAiGradeItem[];
  bal?: number | null;
  eminlik?: string | null;
  qeyd?: string | null;
}

export interface KsqAiStandardsResult {
  suallar?: { n: number; standart?: string | null }[];
}

/** `POST /ksq/ai/class-results` — müəllimin yoxladığı sinif siyahısından bir şagird. */
export interface KsqAiClassStudent {
  ad?: string | null;
  variant?: string | null;
  sehv?: number[] | null;
  duz?: number[] | null;
  cavablar?: (string | null)[] | null;
  aciq?: (number | null)[] | null;
  /** Əl yazısında iki cür oxuna bilən rəqəmlər. */
  supheli?: { n?: number | null; ola_biler?: number | null }[] | null;
}

export interface KsqAiClassResults {
  sinif?: string | null;
  sagirdler?: KsqAiClassStudent[];
  qeyd?: string | null;
}

/** `POST /exams/ai/import` — hazır testdən oxunan suallar; saxlanmır, müəllim yoxlayır. */
export interface ExamImport {
  questions: {
    questionText: string;
    passage?: string | null;
    options: string[];
    /** null — sənəddə açar yoxdur, müəllim özü seçir. */
    correctOptionIndex: number | null;
    hasPicture: boolean;
    pictureNo: number | null;
    kind?: ExamQuestionKind;
    correctAnswer?: string | null;
    orderMatters?: boolean;
    /** Word faylındakı cədvəl: [CƏDVƏL n]. */
    tableNo?: number | null;
    /** Cədvəlin və ya qrafikin səhifə şəklindəki yeri. */
    area?: ExamImportArea | null;
    points?: number | null;
  }[];
  skippedOpen: number;
  note: string;
}

/** Səhifədəki sahə: `page` 1-dən, koordinatlar 0–1000. */
export interface ExamImportArea {
  page: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/* ---------- AI limitləri və xərci ---------- */

export type AiFeatureKey = 'card' | 'openGrade' | 'solve' | 'keyExtract' | 'criteria' | 'standards' | 'syllabus' | 'examImport' | 'classResults';

export interface AiFeatureQuota {
  feature: AiFeatureKey;
  label: string;
  /** month — hər ayın 1-də sıfırlanır; total — bir dəfəlik. */
  period: 'month' | 'total' | 'none';
  limit: number;
  used: number;
  remaining: number;
  resetsAt: string | null;
}

export interface AiQuota {
  features: AiFeatureQuota[];
  /** Saytın gündəlik ümumi AI limiti dolub. */
  globalPaused: boolean;
  /** Admin — müəllim limitlərinə tabe deyil. */
  unlimited: boolean;
  /** Aylıq xərc həddi dolub — AI növbəti ayın 1-nə qədər dayanıb. */
  budgetPaused?: boolean;
}

export interface AiPeriodTotals {
  period: 'today' | 'week' | 'month';
  requests: number;
  failed: number;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
}

export interface AiTeacherUsage {
  userId: string;
  fullName: string;
  email: string;
  requestsThisMonth: number;
  costThisMonthUsd: number;
  costTotalUsd: number;
  lastUsedAt: string | null;
  quotas: AiFeatureQuota[];
}

export interface AiUsageLog {
  createdAt: string;
  fullName: string | null;
  email: string | null;
  feature: AiFeatureKey;
  label: string;
  success: boolean;
  model: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  costEstimated: boolean;
  images: number;
}

/** Adminin paneldən dəyişdiyi limitlər — `PUT /admin/ai-usage/limits`. */
export interface AiLimits {
  cardsPerMonth: number;
  openGradeTotal: number;
  solveTotal: number;
  keyExtractPerMonth: number;
  criteriaPerMonth: number;
  standardsPerMonth: number;
  examImportPerMonth: number;
  globalDailyRequests: number;
  /** Bütün sayt üzrə aylıq xərc həddi (USD). */
  monthlyBudgetUsd: number;
}

export interface AiUsageSummary {
  model: string;
  limits: AiLimits & { maxImagesPerRequest: number };
  /** Aylıq xərc həddi dolub — AI hamı üçün dayanıb. */
  budgetPausedThisMonth: boolean;
  todayRequests: number;
  globalPausedToday: boolean;
  globalPausedAt: string | null;
  totals: AiPeriodTotals[];
  featuresThisMonth: { feature: AiFeatureKey; label: string; requests: number; costUsd: number }[];
  teachers: AiTeacherUsage[];
  recent: AiUsageLog[];
}

/** Təlimə yazılmış istifadəçi (yalnız admin görür). */
export interface TrainingEnrollment {
  enrollmentId: string;
  userId: string;
  fullName: string;
  email: string | null;
  enrolledAt: string;
  progressPercent: number;
  completed: boolean;
  phone?: string | null;
  driveEmail?: string | null;
  driveGrantedAt?: string | null;
}

/** Admin-in e-poçtla əlavə etməsinin nəticəsi. */
export interface AddEnrollmentsResult {
  added: number;
  alreadyEnrolled: string[];
  /** Saytda hesabı yoxdur. */
  notFound: string[];
  pupilAccounts: string[];
  enrollments: TrainingEnrollment[];
}

/** Təlimi səbətə atıb hələ ödəniş etməyən istifadəçi (Admin). */
export interface TrainingCartInterest {
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  addedAt: string;
}
