import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PublicLayout } from './layouts/PublicLayout';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute';
import { TeacherOnlyRoute } from './components/TeacherOnly';
import { Spinner } from './components/ui/Spinner';
import { PanelIndex } from './components/workspace/PanelMenu';

const HomePage = lazy(() => import('./pages/HomePage'));
const TrainingsPage = lazy(() => import('./pages/TrainingsPage'));
const TrainingDetailPage = lazy(() => import('./pages/TrainingDetailPage'));
const TrainingLessonsPage = lazy(() => import('./pages/TrainingLessonsPage'));
const FoldersPage = lazy(() => import('./pages/FoldersPage'));
const FolderDetailPage = lazy(() => import('./pages/FolderDetailPage'));
const BooksPage = lazy(() => import('./pages/BooksPage'));
const BookDetailPage = lazy(() => import('./pages/BookDetailPage'));
const ExamsPage = lazy(() => import('./pages/ExamsPage'));
const ExamDetailPage = lazy(() => import('./pages/ExamDetailPage'));
const ExamRunPage = lazy(() => import('./pages/ExamRunPage'));
const ExamResultPage = lazy(() => import('./pages/ExamResultPage'));
const ResourcesPage = lazy(() => import('./pages/ResourcesPage'));
const ResourceDetailPage = lazy(() => import('./pages/ResourceDetailPage'));
const AuthorPage = lazy(() => import('./pages/AuthorPage'));
const PromptsPage = lazy(() => import('./pages/PromptsPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const DeleteAccountPage = lazy(() => import('./pages/DeleteAccountPage'));
const TermsPage = lazy(() => import('./pages/legal/TermsPage'));
const RefundPage = lazy(() => import('./pages/legal/RefundPage'));
const DeliveryPage = lazy(() => import('./pages/legal/DeliveryPage'));
const PaymentSecurityPage = lazy(() => import('./pages/legal/PaymentSecurityPage'));
const ContactPage = lazy(() => import('./pages/legal/ContactPage'));
const PaymentResultPage = lazy(() => import('./pages/PaymentResultPage'));
const PayoutsTab = lazy(() => import('./components/workspace/admin/PayoutsTab'));
const NewsPage = lazy(() => import('./pages/NewsPage'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'));
const AuthPage = lazy(() => import('./pages/AuthPage'));
const CabinetPage = lazy(() => import('./pages/CabinetPage'));
const CabinetsTab = lazy(() => import('./components/workspace/admin/CabinetsTab'));
const CartPage = lazy(() => import('./pages/CartPage'));
const OrdersPage = lazy(() => import('./pages/OrdersPage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const CertificateVerifyPage = lazy(() => import('./pages/CertificateVerifyPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const TeacherPanelPage = lazy(() => import('./pages/TeacherPanelPage'));
const MyTrainingsTab = lazy(() => import('./components/workspace/teacher/MyTrainingsTab'));
const MyResourcesTab = lazy(() => import('./components/workspace/teacher/MyResourcesTab'));
const UploadTab = lazy(() => import('./components/workspace/teacher/UploadTab'));
const QuizBuilderTab = lazy(() => import('./components/workspace/teacher/QuizBuilderTab'));
const MyCertificatesTab = lazy(
  () => import('./components/workspace/teacher/MyCertificatesTab'),
);
const EarningsTab = lazy(() => import('./components/workspace/teacher/EarningsTab'));
const ExamBuilderTab = lazy(() => import('./components/workspace/teacher/ExamBuilderTab'));
const MyFoldersTab = lazy(() => import('./components/workspace/teacher/MyFoldersTab'));
const FoldersTab = lazy(() => import('./components/workspace/admin/FoldersTab'));
const BooksTab = lazy(() => import('./components/workspace/admin/BooksTab'));
const PurchasedTab = lazy(() => import('./components/workspace/teacher/PurchasedTab'));
const KsqTab = lazy(() => import('./components/workspace/teacher/KsqTab'));

const AdminPanelPage = lazy(() => import('./pages/AdminPanelPage'));
const ModerationTab = lazy(() => import('./components/workspace/admin/ModerationTab'));
const AdminTrainingsTab = lazy(
  () => import('./components/workspace/admin/AdminTrainingsTab'),
);
const ClassExamPage = lazy(() => import('./pages/ClassExamPage'));
const ExamEditorTab = lazy(() => import('./components/workspace/teacher/ExamEditorTab'));
const ExamManageTab = lazy(() => import('./components/workspace/teacher/ExamManageTab'));
const ExamAnswersTab = lazy(() => import('./components/workspace/teacher/ExamAnswersTab'));
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const VerificationsTab = lazy(() => import('./components/workspace/admin/VerificationsTab'));
const VerificationTab = lazy(() => import('./components/workspace/teacher/VerificationTab'));
const UsersTab = lazy(() => import('./components/workspace/admin/UsersTab'));
const SalesTab = lazy(() => import('./components/workspace/admin/SalesTab'));
const AdminCertificatesTab = lazy(
  () => import('./components/workspace/admin/AdminCertificatesTab'),
);
const DashboardTab = lazy(() => import('./components/workspace/admin/DashboardTab'));
const AdminExamsTab = lazy(() => import('./components/workspace/admin/AdminExamsTab'));
const NewsTab = lazy(() => import('./components/workspace/admin/NewsTab'));
const LogsTab = lazy(() => import('./components/workspace/admin/LogsTab'));
const AiUsageTab = lazy(() => import('./components/workspace/admin/AiUsageTab'));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        {/* Publik səhifələr */}
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          {/* Şagird hesabına bağlıdır (backend də bağlayır). */}
          <Route element={<TeacherOnlyRoute />}>
            <Route path="telimler" element={<TrainingsPage />} />
            <Route path="telimler/:id" element={<TrainingDetailPage />} />
            <Route path="qovluqlar" element={<FoldersPage />} />
            <Route path="qovluqlar/:id" element={<FolderDetailPage />} />
          </Route>
          <Route path="kitablar" element={<BooksPage />} />
          <Route path="kitablar/:id" element={<BookDetailPage />} />
          <Route path="sinaqlar" element={<ExamsPage />} />
          <Route path="sinaqlar/:id" element={<ExamDetailPage />} />
          {/* Sinif kodu ilə sınaq — şagird hesab açmır. */}
          <Route path="sinif" element={<ClassExamPage />} />
          <Route path="sinif/:code" element={<ClassExamPage />} />
          <Route path="resurslar" element={<ResourcesPage />} />
          <Route path="resurslar/:id" element={<ResourceDetailPage />} />
          <Route path="muellif/:id" element={<AuthorPage />} />
          <Route path="promptlar" element={<PromptsPage />} />
          <Route path="haqqimizda" element={<AboutPage />} />
          <Route path="mexfilik" element={<PrivacyPage />} />
          <Route path="hesabi-sil" element={<DeleteAccountPage />} />
          <Route path="istifade-sertleri" element={<TermsPage />} />
          <Route path="geri-qaytarma" element={<RefundPage />} />
          <Route path="xidmetin-teqdimi" element={<DeliveryPage />} />
          <Route path="odenis-tehlukesizliyi" element={<PaymentSecurityPage />} />
          <Route path="elaqe" element={<ContactPage />} />
          <Route path="xeberler" element={<NewsPage />} />
          <Route path="xeberler/:id" element={<BlogPostPage />} />
          <Route path="blog/:id" element={<BlogPostPage />} />
          {/* Sertifikatdakı QR kodun hədəfi — publikdir. */}
          <Route path="sertifikat-yoxla" element={<CertificateVerifyPage />} />
          <Route path="sertifikat-yoxla/:code" element={<CertificateVerifyPage />} />
          {/* Mobil tətbiqin Profil tabı — qonaq üçün də açıqdır (giriş təklifi). */}
          <Route path="profil" element={<ProfilePage />} />

          <Route path="sifre-unutdum" element={<ForgotPasswordPage />} />
          <Route path="sifre-berpa" element={<ResetPasswordPage />} />

          {/* Yalnız qonaq */}
          <Route element={<GuestRoute />}>
            <Route path="giris" element={<AuthPage />} />
          </Route>

          {/* Yalnız login */}
          <Route element={<ProtectedRoute />}>
            <Route path="sebet" element={<CartPage />} />
            <Route path="bildirisler" element={<NotificationsPage />} />
            <Route path="sifre" element={<ChangePasswordPage />} />
            <Route path="sifarisler" element={<OrdersPage />} />
            {/* Bank BACKREF-dən sonra: status backend-dən oxunur. */}
            <Route path="odenis/ugurlu" element={<PaymentResultPage />} />
            <Route path="odenis/ugursuz" element={<PaymentResultPage />} />
          </Route>
          <Route element={<ProtectedRoute message="İmtahan üçün hesaba daxil olun" />}>
            <Route path="imtahan/:resourceId" element={<QuizPage />} />
          </Route>
          {/* Dərslər yalnız təlimə yazılanlara açıqdır — backend 403 qaytarır. */}
          <Route element={<ProtectedRoute message="Dərslər üçün hesaba daxil olun" />}>
            <Route path="telimler/:id/dersler" element={<TrainingLessonsPage />} />
          </Route>
          <Route element={<ProtectedRoute message="Kabinet üçün hesaba daxil olun" />}>
            <Route path="kabinet" element={<CabinetPage />} />
            <Route path="kabinet/:id" element={<CabinetPage />} />
          </Route>
          <Route element={<ProtectedRoute message="Sınaq üçün hesaba daxil olun" />}>
            <Route path="sinaqlar/:id/cehd/:attemptId" element={<ExamRunPage />} />
            <Route path="sinaq-neticesi/:attemptId" element={<ExamResultPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Müəllim paneli */}
        <Route element={<ProtectedRoute role="Teacher" />}>
          <Route path="panel" element={<TeacherPanelPage />}>
            <Route index element={<PanelIndex kind="teacher" />} />
            <Route path="telimlerim" element={<MyTrainingsTab />} />
            <Route path="qovluqlarim" element={<MyFoldersTab />} />
            <Route path="aldiqlarim" element={<PurchasedTab />} />
            <Route path="resurslarim" element={<MyResourcesTab />} />
            <Route path="yukle" element={<UploadTab />} />
            <Route path="imtahanlar" element={<QuizBuilderTab />} />
            <Route path="sinaqlarim" element={<ExamBuilderTab />} />
            <Route path="sinaqlarim/yeni" element={<ExamEditorTab />} />
            <Route path="sinaqlarim/:id" element={<ExamManageTab />} />
            <Route path="sinaqlarim/:id/redakte" element={<ExamEditorTab />} />
            <Route path="sinaqlarim/:id/cavab/:kind/:attemptId" element={<ExamAnswersTab />} />
            <Route path="sertifikatlarim" element={<MyCertificatesTab />} />
            <Route path="qazanc" element={<EarningsTab />} />
            <Route path="tesdiq" element={<VerificationTab />} />
            <Route path="ksq-yoxlama" element={<KsqTab />} />
          </Route>
        </Route>

        {/* Admin paneli */}
        <Route element={<ProtectedRoute role="Admin" />}>
          <Route path="admin" element={<AdminPanelPage />}>
            <Route index element={<PanelIndex kind="admin" />} />
            <Route path="icmal" element={<DashboardTab />} />
            <Route path="moderasiya" element={<ModerationTab />} />
            <Route path="sinaqlar" element={<AdminExamsTab />} />
            <Route path="telimler" element={<AdminTrainingsTab />} />
            <Route path="kabinetler" element={<CabinetsTab />} />
            <Route path="qovluqlar" element={<FoldersTab />} />
            <Route path="kitablar" element={<BooksTab />} />
            <Route path="muellim-tesdiqi" element={<VerificationsTab />} />
            <Route path="istifadeciler" element={<UsersTab />} />
            <Route path="satis" element={<SalesTab />} />
            <Route path="sertifikatlar" element={<AdminCertificatesTab />} />
            <Route path="odenisler" element={<PayoutsTab />} />
            <Route path="ai-xerci" element={<AiUsageTab />} />
            <Route path="xeberler" element={<NewsTab />} />
            <Route path="loglar" element={<LogsTab />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
