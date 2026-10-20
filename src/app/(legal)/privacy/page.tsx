"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { LEGAL } from "@/lib/legal";

export default function PrivacyPage() {
  const { locale } = useI18n();
  return locale === "tr" ? <Tr /> : <En />;
}

function Tr() {
  return (
    <>
      <h1>KVKK Aydınlatma Metni ve Gizlilik Politikası</h1>
      <p className="text-sm text-muted">Sürüm: {LEGAL.version}</p>

      <p>
        StuZync, TÜBİTAK 2209-A Üniversite Öğrencileri Araştırma Projeleri
        Destekleme Programı kapsamında geliştirilen, üniversite öğrencilerine
        yönelik bir iletişim ve paylaşım platformudur. Bu metin, 6698 sayılı
        Kişisel Verilerin Korunması Kanunu (KVKK) 10. maddesi uyarınca kişisel
        verilerinin nasıl işlendiği konusunda seni bilgilendirmek için
        hazırlanmıştır.
      </p>

      <h2>1. Veri sorumlusu</h2>
      <p>
        {LEGAL.controller}, {LEGAL.institution}. İletişim:{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
      </p>

      <h2>2. İşlenen kişisel veriler</h2>
      <table>
        <thead>
          <tr>
            <th>Kategori</th>
            <th>Veriler</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Kimlik ve iletişim</td>
            <td>Ad soyad, üniversite e-posta adresi (.edu.tr)</td>
          </tr>
          <tr>
            <td>Eğitim ve profil</td>
            <td>
              Üniversite, bölüm, sınıf, başlık, topluluk/görev deneyimleri,
              profil fotoğrafı (isteğe bağlı)
            </td>
          </tr>
          <tr>
            <td>Paylaşılan içerik</td>
            <td>
              Gönderi, yorum, beğeni, grup ve kanal mesajları, duyuru, etkinlik,
              paylaşılan dosya ve görseller
            </td>
          </tr>
          <tr>
            <td>İşlem güvenliği</td>
            <td>
              Oturum bilgisi, bildirim ve moderasyon kayıtları (bildirimler,
              kısıtlama kararları)
            </td>
          </tr>
          <tr>
            <td>Araştırma verisi (sadece açık rızanla)</td>
            <td>
              Olay türü ve zamanı (ör. &quot;oturum açtı&quot;, &quot;gönderi
              paylaştı&quot;). İçerik kaydedilmez.
            </td>
          </tr>
        </tbody>
      </table>

      <h2>3. İşleme amaçları ve hukuki sebepler</h2>
      <ul>
        <li>
          <strong>Hizmetin sunulması</strong> (hesap, gruplar, mesajlaşma,
          paylaşım): KVKK md. 5/2-c, sözleşmenin kurulması ve ifası.
        </li>
        <li>
          <strong>Güvenlik ve içerik denetimi</strong> (küfür filtresi,
          bildirim, moderasyon, yapay zeka ile otomatik tarama): KVKK md. 5/2-f,
          meşru menfaat (kullanıcıların güvenliği).
        </li>
        <li>
          <strong>TÜBİTAK pilot araştırması</strong> (anonim kullanım ölçümü):
          KVKK md. 5/1, açık rıza. Rıza isteğe bağlıdır; vermemen platformu
          kullanmanı engellemez. Ayarlar sayfasından istediğin zaman geri
          çekebilirsin.
        </li>
      </ul>

      <h2>4. Otomatik içerik denetimi</h2>
      <p>
        Herkese açık içerikler (gönderi, yorum, ad, başlık, deneyim, duyuru,
        etkinlik ve görseller) topluluk güvenliği için Google Cloud yapay zeka
        servisleriyle (Cloud Vision, Vertex AI Gemini) otomatik olarak taranır.
        Uygunsuz bulunan içerik gizlenir ve bir insan moderatör tarafından
        incelenir; nihai kararı insan verir.{" "}
        <strong>Özel grup ve kanal mesajları yapay zeka ile taranmaz.</strong>
      </p>

      <h2>5. Aktarım</h2>
      <p>
        Veriler, hizmetin çalışması için gerekli altyapı sağlayıcılarıyla
        paylaşılır: Google (Firebase kimlik doğrulama, veritabanı ve dosya
        depolama; Avrupa Birliği bölgesi) ve Vercel (web barındırma). Bu
        sağlayıcıların sunucuları yurt dışında bulunabileceğinden aktarım KVKK
        md. 9&apos;da öngörülen şartlara uygun olarak yapılır. Veriler reklam
        veya pazarlama amacıyla üçüncü kişilerle paylaşılmaz, satılmaz.
      </p>
      <p>
        Araştırma sonuçları yalnızca toplu ve anonim istatistik olarak
        raporlanır; kimliğin raporlarda yer almaz.
      </p>

      <h2>6. Saklama ve silme</h2>
      <ul>
        <li>Veriler hesabın açık olduğu sürece saklanır.</li>
        <li>
          Hesabını Ayarlar sayfasından sildiğinde profilin, profil fotoğrafın,
          deneyimlerin ve akıştaki gönderilerin (ekleriyle birlikte) kalıcı
          olarak silinir.
        </li>
        <li>
          Gruplara gönderdiğin mesajlar, paylaştığın dosyalar ve başkalarının
          gönderilerine yaptığın yorumlar, grup sohbetlerinin bütünlüğü için
          kalır; bunların silinmesini e-posta ile talep edebilirsin.
        </li>
        <li>
          Araştırma verileri takma adla (kimliğinden ayrılarak) proje
          raporlaması için gerekli süre boyunca saklanır; rızanı geri çekersen
          analizden çıkarılır.
        </li>
      </ul>

      <h2>7. Haklarınız (KVKK md. 11)</h2>
      <p>
        Kişisel verilerinin işlenip işlenmediğini öğrenme, bilgi talep etme,
        amacına uygun kullanılıp kullanılmadığını öğrenme, aktarıldığı kişileri
        bilme, eksik veya yanlışsa düzeltilmesini, silinmesini isteme, otomatik
        sistemlerle analiz sonucu aleyhine bir sonuç çıkmasına itiraz etme ve
        zarara uğraman halinde giderilmesini talep etme haklarına sahipsin.
        Taleplerini{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>{" "}
        adresine iletebilirsin; en geç 30 gün içinde yanıtlanır.
      </p>

      <h2>8. Çerezler</h2>
      <p>
        Reklam veya takip çerezi kullanılmaz. Oturumun açık kalması için
        Firebase&apos;in gerekli depolama alanı ve dil tercihin için tarayıcı
        depolaması kullanılır.
      </p>

      <p className="mt-8 text-sm text-muted">
        Ayrıca bkz. <Link href="/terms">Kullanım Koşulları</Link>.
      </p>
    </>
  );
}

function En() {
  return (
    <>
      <h1>Privacy Notice (KVKK)</h1>
      <p className="text-sm text-muted">
        Version: {LEGAL.version}. In case of any difference, the Turkish version
        prevails.
      </p>
      <p>
        StuZync is a communication and sharing platform for university students,
        developed under TÜBİTAK&apos;s 2209-A programme. This notice explains
        how your personal data is processed under Turkish Personal Data
        Protection Law No. 6698 (KVKK).
      </p>
      <h2>1. Data controller</h2>
      <p>
        {LEGAL.controller}, {LEGAL.institution}. Contact:{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
      </p>
      <h2>2. Data we process</h2>
      <ul>
        <li>Identity and contact: name, university email (.edu.tr)</li>
        <li>
          Profile: university, department, year, headline, experience, optional
          profile photo
        </li>
        <li>
          Content: posts, comments, likes, group and channel messages,
          announcements, events, files
        </li>
        <li>Security: session data, notifications and moderation records</li>
        <li>
          Research data (only with your explicit consent): event type and time,
          never content
        </li>
      </ul>
      <h2>3. Purposes and legal bases</h2>
      <ul>
        <li>Providing the service: performance of a contract (KVKK 5/2-c)</li>
        <li>
          Safety and moderation, including automated AI screening: legitimate
          interest (KVKK 5/2-f)
        </li>
        <li>
          TÜBİTAK pilot research: explicit consent (KVKK 5/1), optional and
          revocable in Settings
        </li>
      </ul>
      <h2>4. Automated moderation</h2>
      <p>
        Public content and images are screened with Google Cloud AI (Cloud
        Vision, Vertex AI Gemini). Flagged content is hidden and reviewed by a
        human moderator who makes the final decision. Private group and channel
        messages are never scanned by AI.
      </p>
      <h2>5. Transfers</h2>
      <p>
        Data is shared only with infrastructure providers: Google (Firebase, EU
        region) and Vercel (hosting), in line with KVKK Article 9. Data is never
        sold or used for advertising. Research results are reported only as
        anonymous aggregates.
      </p>
      <h2>6. Retention and deletion</h2>
      <p>
        Data is kept while your account is active. Deleting your account
        permanently removes your profile, photo, experience and feed posts with
        attachments. Group messages, shared files and comments on others&apos;
        posts remain for conversation integrity; you can request their deletion
        by email. Research data is pseudonymised and excluded if you withdraw
        consent.
      </p>
      <h2>7. Your rights (KVKK Article 11)</h2>
      <p>
        You can request access, correction, deletion, information about
        transfers, and object to automated decisions. Email{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>; we
        reply within 30 days.
      </p>
      <h2>8. Cookies</h2>
      <p>
        No advertising or tracking cookies. Only storage needed for sign-in and
        your language.
      </p>
      <p className="mt-8 text-sm text-muted">
        See also the <Link href="/terms">Terms of Use</Link>.
      </p>
    </>
  );
}
