import { Link } from 'react-router-dom';
import { LegalPage, LegalSection } from '../../components/legal/LegalLayout';
import { RefundContactNote } from '../../components/legal/RefundContactNote';
import { RESPONSE_DAYS, SUPPORT_EMAIL, TERMS_UPDATED_AT } from '../../data/legal';

/**
 * Geri qaytarma siyasəti. Çap kitabı ayrıca bənddədir. Qərar: rəqəmsal məhsul yalnız xəta hallarında qaytarılır
 * (texniki xəta, ikiqat ödəniş, təsvirə uyğunsuzluq). Kart sistemləri bunun açıq yazılmasını tələb edir.
 */
export default function RefundPage() {
  return (
    <LegalPage
      title="Geri qaytarma siyasəti"
      updatedAt={TERMS_UPDATED_AT}
      intro={
        <p>
          Rəqəmsal məhsullar ödəniş təsdiqləndikdən dərhal sonra istifadəyə verilir. Ona görə onların dəyəri,
          aşağıda göstərilən hallar istisna olmaqla, geri qaytarılmır. Çap kitablarının qaydası 5-ci bənddədir.
        </p>
      }
    >
      <RefundContactNote />

      <LegalSection title="1. Pulun qaytarıldığı hallar">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Texniki xəta:</strong> ödəniş edilib, lakin məhsula giriş açılmayıb və biz
            problemi müraciətdən sonra {RESPONSE_DAYS} iş günü ərzində həll edə bilməmişik.
          </li>
          <li>
            <strong>İkiqat ödəniş:</strong> eyni sifariş üçün kartdan bir neçə dəfə pul çıxılıb —
            artıq ödənilən məbləğ həmişə tam qaytarılır.
          </li>
          <li>
            <strong>Məhsul təsvirə uyğun deyil:</strong> fayl açılmır, zədəlidir, boşdur və ya
            məzmunu səhifədəki təsvirdən əhəmiyyətli dərəcədə fərqlənir.
          </li>
          <li>
            <strong>Canlı təlim ləğv edilib:</strong> təlim bizim tərəfimizdən ləğv edilərsə və ya
            təxirə salınarsa və yeni tarix sizə uyğun deyilsə — tam qaytarılır.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="2. Qaytarılmayan hallar">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            fikrinizi dəyişdiyiniz, məhsulu səhvən aldığınız və ya artıq lazım olmadığı hallarda;
          </li>
          <li>resurs endirildikdən, video təlimə və ya sınağa başlandıqdan sonra;</li>
          <li>müəllim qovluğuna giriş verildikdən sonra;</li>
          <li>canlı təlimdə iştirak etmədiyiniz halda (təlim baş tutubsa).</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Necə müraciət etmək">
        <ol className="list-decimal space-y-2 pl-5">
          <li>
            {SUPPORT_EMAIL} ünvanına yazın: sifariş nömrəsi (məs. MIM-1234,{' '}
            <Link to="/sifarisler" className="text-brand-blue underline">
              Sifarişlərim
            </Link>{' '}
            bölməsində görünür), problemin təsviri və mümkünsə ekran görüntüsü.
          </li>
          <li>Müraciətə {RESPONSE_DAYS} iş günü ərzində cavab veririk.</li>
          <li>
            Qaytarma təsdiqlənərsə, pul ödəniş edilən karta qaytarılır. Pulun hesaba düşməsi
            bankınızdan asılı olaraq 3–30 iş günü çəkə bilər.
          </li>
        </ol>
        <p>Müraciət ödəniş tarixindən sonra 30 gün ərzində qəbul olunur.</p>
      </LegalSection>

      <LegalSection title="4. Qaytarmadan sonra">
        <p>
          Pul qaytarıldıqda alınmış məhsula giriş bağlanır. Müəllimin həmin satışdan payı onun
          balansından çıxılır.
        </p>
      </LegalSection>

      <LegalSection title="5. Çap kitabları">
        <ul className="list-disc space-y-2 pl-5">
          <li>Kitab hələ poçta verilməyibsə, sifarişi ləğv edə bilərsiniz: məbləğ çatdırılma haqqı ilə birgə tam qaytarılır.</li>
          <li>
            Kitab zədəli, çap qüsurlu və ya sifariş etdiyinizdən fərqli gəlibsə, şəklini göndərin: kitabı öz hesabımıza
            dəyişirik və ya pulu çatdırılma haqqı ilə birgə qaytarırıq.
          </li>
          <li>Göndəriş poçtda itibsə, kitabı yenidən göndəririk və ya pulu tam qaytarırıq.</li>
          <li>Digər hallarda qaytarma və dəyişdirmə istehlakçı hüquqları haqqında qanunvericiliyə uyğun aparılır.</li>
        </ul>
      </LegalSection>
    </LegalPage>
  );
}
