# Canlıya Alma Rehberi

Sıra önemli: önce kurallar, sonra site, en son pilot kullanıcılar.

## 0. Ön koşullar

- [ ] Firebase projesi senin hesabında (`stuzync-v2`)
- [ ] Authentication > Email/Password açık
- [ ] Firestore oluşturuldu (konum: `europe-west`)
- [ ] **Blaze planı** (dosya paylaşımı/Storage ve yapay zeka denetimi için zorunlu). Ücretsiz kota pilot için yeterli; Google Cloud'da **bütçe uyarısı** kur: https://console.cloud.google.com/billing/budgets
- [ ] Storage bucket oluşturuldu

## 0a. v2.1 veri geçişi (eski verisi olan proje için, kurallardan ÖNCE)

Bu sürümle e-posta gizli belgeye, ban kayıtları `restrictions` koleksiyonuna, grup üyeleri `members` alt koleksiyonuna taşındı. Hiç kullanıcısı olmayan yeni bir projede bu adımı atla.

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\yol\servis-hesabi.json"
npm run migrate:v2.1 -- --dry     # önce ne yapılacağını gör
npm run migrate:v2.1              # uygula
```

Sonra 1. adımla kuralları ve indeksleri yükle. Yeni `collectionGroup` indekslerinin (üyelikler, hesap silme) oluşması birkaç dakika sürebilir; Firebase Console > Firestore > Indexes ekranında "Enabled" olmasını bekle.

> **Not:** Profil/topluluk fotoğrafı onayı, onaylı katılım, bildirimler, yapay zeka denetimi ve hesap silmenin tamamı Cloud Functions'a bağlıdır. Pilot kullanıcılar gelmeden Blaze'e geçip fonksiyonları yüklemiş ol.

## 1. Kuralları ve indeksleri yükle

```powershell
cd C:\Users\zerde\Projects\stuzync-2
npx firebase-tools login
npx firebase-tools use --add
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage
```

İlk Storage yüklemesinde Firebase, Storage kurallarının Firestore'u okumasına izin ister: **evet**.

## 1a. Kendini yönetici yap

Firebase Console > Firestore > **Start collection** > `admins` > belge kimliği = senin **uid**'in, bir alan ekle (ör. `role` = `kurucu`). Sayfayı yenileyince üst menüde gösterge simgesi çıkar: `/admin`.
Yönetici panelinden moderatör atayabilir, "StuZync ekibi" rozeti verebilir, gönderi sabitleyebilir ve kullanım istatistiklerini görebilirsin. Özel grup mesajları yönetici için de kapalıdır.

## 1b. Moderatör ekle

Firebase Console > Firestore > `moderators` koleksiyonu > belge kimliği = moderatörün **uid**'si (Authentication sekmesinden kopyala), alan: `university` (string) = `adu`. Moderatör sayfayı yenileyince üst menüde kalkan simgesi çıkar. Uygulamadan kimse moderatör atayamaz; bu bilinçli bir güvenlik tercihi.

## 1c. Yapay zeka denetimi (Blaze'den sonra, en son)

1. Google Cloud Console'da bu API'leri aç: **Cloud Vision API**, **Vertex AI API** (ayrıca Functions için istenen Cloud Build, Artifact Registry, Eventarc API'lerine "evet" de).
2. Fonksiyonların bölgesi Storage kovasıyla aynı olmalı. Kova `europe-west1` değilse `functions/.env` dosyasına `FUNCTIONS_REGION=<kova bölgesi>` yaz.
3. Yükle:

```powershell
cd C:\Users\zerde\Projects\stuzync-2\functions
npm install
cd ..
npx firebase-tools deploy --only functions
```

4. Dene: akışa uygunsuz bir test gönderisi at (birkaç saniyede gizlenmeli ve moderatör panelinde "Yapay zeka" etiketiyle görünmeli). Temiz bir görsel yükle (üyelere açılmalı).
5. Maliyet: pilot ölçeğinde Vision ayda ilk 1000 görsel ücretsiz, Gemini Flash-Lite çok düşük maliyetli. Bütçe uyarısı yine de açık olsun.

İsteğe bağlı ayarlar (`functions/.env`): `GEMINI_MODEL` (varsayılan `gemini-2.5-flash-lite`), `GEMINI_LOCATION` (varsayılan `europe-west1`).

## 2. Siteyi Vercel'e al

1. Kodu GitHub'a gönder (private repo).
2. https://vercel.com/new adresinden repoyu içe aktar. Framework otomatik olarak Next.js seçilir.
3. **Environment Variables** bölümüne `.env.local` içindeki 6 `NEXT_PUBLIC_FIREBASE_*` değişkenini ekle.
4. Deploy.

## 3. Firebase'e alan adını tanıt

Firebase Console > Authentication > Settings > **Authorized domains** > Vercel adresini (ve varsa kendi alan adını) ekle. Bunu yapmazsan doğrulama e-postası bağlantıları çalışmaz.

## 4. Duman testi (canlıda, 10 dakika)

- [ ] İki farklı `.edu.tr` hesabıyla kayıt ol, e-postaları doğrula
- [ ] `.edu.tr` olmayan bir adresle kayıt **reddediliyor**
- [ ] Grup aç, ikinci hesapla katıl, karşılıklı mesajlaş
- [ ] Duyuru ve etkinlik oluştur, ikinci hesapla "Katılıyorum" de
- [ ] Dosya yükle (PDF), ikinci hesapla aç; 20 MB üstü dosya **reddediliyor**
- [ ] Akışa gönderi at, beğen, yorum yap
- [ ] Ayarlardan dili değiştir, araştırma onayını kapat/aç
- [ ] Firestore konsolunda `events` koleksiyonuna olayların düştüğünü gör

## 5. Yük testi (sonuç raporu için)

Java 21+ kurulu olmalı. Emülatörde çalışır, gerçek projeye dokunmaz:

```powershell
npm run test:load
$env:LOAD_USERS=100; $env:LOAD_MESSAGES=20; npm run test:load
```

Çıkan tabloyu (p50/p95 gecikme, hata oranı, işlem/sn) sonuç raporuna ekle.

## 6. Pilot sonrası veri

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\yol\servis-hesabi.json"
$env:EXPORT_SALT="uzun-rastgele-gizli-bir-metin"
npm run export:events
```

Servis hesabı anahtarı: Firebase Console > Project settings > Service accounts > Generate new private key. **Bu dosyayı asla GitHub'a koyma** (`.gitignore` engelliyor).

## 7. Güvenlik sıkılaştırma (pilottan önce)

### App Check (bot ve betik saldırılarına karşı)
1. Google Cloud Console > **reCAPTCHA** > anahtar oluştur (Website, alan adı: Vercel adresi ve stuzync.app):
   https://console.cloud.google.com/security/recaptcha?project=stuzync-2
2. Firebase Console > **App Check** > web uygulamasını seç > reCAPTCHA Enterprise > site anahtarını gir:
   https://console.firebase.google.com/project/stuzync-2/appcheck
3. Vercel > Settings > Environment Variables: `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` = site anahtarı, sonra yeniden deploy.
4. App Check > APIs sekmesinde birkaç gün **izleme** modunda bekle (doğrulanmış istek oranı %95+ olmalı), sonra Firestore, Storage ve Authentication için **Enforce** et.

### Firestore yedekleme
Firestore > **Disaster recovery** > günlük yedek (7 gün saklama) aç:
https://console.firebase.google.com/project/stuzync-2/firestore/databases/-default-/disaster-recovery

### Türkçe doğrulama e-postası
Authentication > **Templates** > Email address verification > dili **Türkçe** yap, gönderen adını "StuZync" yap. Kendi alan adı alındığında "Customize domain" ile `noreply@stuzync.app` üzerinden gönder (spam'e düşmeyi azaltır):
https://console.firebase.google.com/project/stuzync-2/authentication/emails

### Hukuki metinler
`/privacy` (KVKK aydınlatma) ve `/terms` (kullanım koşulları) sayfaları hazır. İletişim e-postası ve veri sorumlusu bilgisi `src/lib/legal.ts` içinde. **Pilot öncesi danışman hoca ve etik kurul tarafından gözden geçirilmeli** (hukuki danışmanlık yerine geçmez).
