"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { LEGAL } from "@/lib/legal";

export default function TermsPage() {
  const { locale } = useI18n();
  return locale === "tr" ? <Tr /> : <En />;
}

function Tr() {
  return (
    <>
      <h1>Kullanım Koşulları</h1>
      <p className="text-sm text-muted">Sürüm: {LEGAL.version}</p>

      <h2>1. Kimler kullanabilir</h2>
      <p>
        StuZync, geçerli bir Türk üniversitesi e-posta adresine (.edu.tr) sahip
        öğrenciler içindir. Hesabını yalnızca sen kullanabilirsin; şifreni
        kimseyle paylaşma.
      </p>

      <h2>2. Pilot aşaması</h2>
      <p>
        StuZync bir TÜBİTAK 2209-A araştırma projesi kapsamında pilot olarak
        sunulmaktadır. Hizmet &quot;olduğu gibi&quot; sağlanır; kesintiler,
        hatalar ve değişiklikler olabilir. Önemli dosyalarının yedeğini kendin
        de tut.
      </p>

      <h2>3. Topluluk kuralları</h2>
      <ul>
        <li>
          Saygılı ol. Hakaret, taciz, zorbalık, tehdit ve nefret söylemi
          yasaktır.
        </li>
        <li>Cinsel, şiddet içeren ya da yasa dışı içerik paylaşma.</li>
        <li>
          Başkasının kişisel bilgilerini (telefon, adres, fotoğraf) izinsiz
          paylaşma.
        </li>
        <li>Başkası adına hesap açma ya da kendini başkası gibi gösterme.</li>
        <li>Spam, reklam ve dolandırıcılık yapma.</li>
        <li>
          Telif hakkına saygı göster: ders materyallerini paylaşırken hocanın ve
          yayıncının haklarına dikkat et.
        </li>
      </ul>

      <h2>4. İçeriğin sana aittir</h2>
      <p>
        Paylaştığın içeriğin sorumluluğu sana aittir. İçeriğini platformda
        göstermemiz için gereken sınırlı kullanım iznini bize vermiş olursun; bu
        izin içeriği sildiğinde sona erer.
      </p>

      <h2>5. Denetim ve yaptırımlar</h2>
      <p>
        Topluluk güvenliği için içerikler kelime filtresi ve yapay zeka ile
        otomatik taranır, kullanıcı bildirimleri moderatörlerce incelenir.
        Kurallara aykırı içerik gizlenebilir veya silinebilir; tekrarında
        hesabın kısıtlanabilir (okuyabilir ama paylaşım yapamazsın). Bir karara
        itiraz etmek için{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>{" "}
        adresine yazabilirsin.
      </p>

      <h2>6. Gruplar</h2>
      <p>
        Grup kurucuları ve yöneticileri kendi gruplarında duyuru, etkinlik ve
        kanal yönetiminden ve grup içi düzenden sorumludur; bu kuralları onlar
        da uygulamak zorundadır.
      </p>

      <h2>7. Hesabın sonlandırılması</h2>
      <p>
        Hesabını istediğin zaman Ayarlar sayfasından silebilirsin. Ayrıntılar
        için <Link href="/privacy">Aydınlatma Metni</Link>&apos;ne bak.
      </p>

      <h2>8. Değişiklikler</h2>
      <p>
        Bu koşullar güncellenebilir. Önemli değişikliklerde platform üzerinden
        duyuru yapılır.
      </p>
    </>
  );
}

function En() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p className="text-sm text-muted">
        Version: {LEGAL.version}. In case of any difference, the Turkish version
        prevails.
      </p>
      <h2>1. Eligibility</h2>
      <p>
        StuZync is for students with a valid Turkish university email (.edu.tr).
        Keep your password private.
      </p>
      <h2>2. Pilot</h2>
      <p>
        StuZync is a pilot within a TÜBİTAK 2209-A research project and is
        provided &quot;as is&quot;. Outages and changes may happen; keep your
        own backups.
      </p>
      <h2>3. Community rules</h2>
      <ul>
        <li>Be respectful: no insults, harassment, threats or hate speech.</li>
        <li>No sexual, violent or illegal content.</li>
        <li>
          Don&apos;t share others&apos; personal information without permission.
        </li>
        <li>No impersonation, spam, advertising or scams.</li>
        <li>Respect copyright when sharing course materials.</li>
      </ul>
      <h2>4. Your content</h2>
      <p>
        You are responsible for what you share and grant us a limited licence to
        display it on the platform, which ends when you delete it.
      </p>
      <h2>5. Moderation</h2>
      <p>
        Content is screened by a word filter and AI, and reports are reviewed by
        moderators. Violating content may be hidden or removed and repeated
        violations may restrict your account. Appeals:{" "}
        <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>
      </p>
      <h2>6. Groups</h2>
      <p>
        Group founders and admins are responsible for order in their groups and
        must follow these rules.
      </p>
      <h2>7. Termination and changes</h2>
      <p>
        You can delete your account anytime in Settings (see the{" "}
        <Link href="/privacy">Privacy Notice</Link>). These terms may change;
        major changes will be announced on the platform.
      </p>
    </>
  );
}
