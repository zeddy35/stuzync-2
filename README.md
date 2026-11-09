# StuZync v2

Üniversite öğrencileri için ders grupları, topluluklar, duyurular ve paylaşımları tek platformda toplayan öğrenci iletişim platformu.

> Bu proje **TÜBİTAK 2209-A Üniversite Öğrencileri Araştırma Projeleri Destekleme Programı** kapsamında desteklenmektedir.

## Teknoloji

- **Next.js 15** (App Router) + TypeScript + Tailwind CSS v4
- **Firebase**: Authentication, Firestore, Storage
- Güvenlik: `firestore.rules` ve `storage.rules` (sadece `.edu.tr` e-postasını doğrulamış öğrenciler)

## Kurulum

```bash
npm install
cp .env.example .env.local     # Windows: copy .env.example .env.local
# .env.local içine Firebase web uygulaması değerlerini gir
npm run dev
```

Tarayıcıda: http://localhost:3000

### Firebase Console ayarları

1. Yeni proje oluştur: https://console.firebase.google.com/
2. **Build > Authentication > Sign-in method**: Email/Password'ü aç.
3. **Build > Firestore Database**: Veritabanı oluştur (konum: `europe-west`, production mode).
4. **Build > Storage**: Bucket oluştur.
5. **Project settings > General > Your apps**: Web app ekle, çıkan değerleri `.env.local`'a yaz.
6. Güvenlik kurallarını yükle:

```bash
npx firebase-tools login
npx firebase-tools use --add          # projeni seç
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage
```

## Güvenlik kuralı testleri

Java 21+ gerekir.

```bash
cd tests/rules
npm install
npm test
```

## Klasör yapısı

```
src/
  app/
    page.tsx              Karşılama sayfası
    (auth)/register       Kayıt (.edu.tr zorunlu, araştırma onayı)
    (auth)/login          Giriş + şifre sıfırlama
    (auth)/verify         E-posta doğrulama
    (app)/feed            Kampüs akışı (gönderi, beğeni, yorum)
    (app)/groups          Gruplar: mesaj, duyuru, etkinlik, dosya
    (app)/announcements   Tüm gruplardan duyuru akışı
    (app)/events          Tüm gruplardan yaklaşan etkinlikler
    (app)/settings        Profil, araştırma onayı, dil (Sistem / TR / EN)
    (app)/dashboard       Giriş yapmış öğrencinin ana paneli
    (app)/moderation      Moderatör paneli (bildirimler, gizle/sil/kısıtla)
  contexts/auth-provider  Oturum ve profil durumu
  i18n/                   TR + EN sözlükler, dil sağlayıcı
  lib/edu.ts              .edu.tr doğrulama, üniversite çıkarımı
  lib/research.ts         Pilot çalışması için anonim olay kaydı
  lib/firebase/client.ts  Firebase istemcisi
  lib/moderation/         Kelime filtresi ve bildirim işlemleri
functions/                Yapay zeka denetimi (Vision + Gemini), Blaze sonrası
docs/                     Veri modeli ve TÜBİTAK takip belgeleri
```

Ayrıntılar: [docs/VERI_MODELI.md](docs/VERI_MODELI.md), [docs/TUBITAK_TAKIP.md](docs/TUBITAK_TAKIP.md), [docs/CANLIYA_ALMA.md](docs/CANLIYA_ALMA.md), [docs/PILOT_ANKETI.md](docs/PILOT_ANKETI.md), [docs/MARKA.md](docs/MARKA.md), [docs/KENAR_DURUMLARI.md](docs/KENAR_DURUMLARI.md), [docs/ACILIS_ICERIGI.md](docs/ACILIS_ICERIGI.md)

## Betikler

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi |
| `npm run test:rules` | Güvenlik kuralı testleri (Java 21+ gerekir) |
| `npm run dev:demo` | Emülatörde örnek verilerle demo (Java gerekir, canlıya dokunmaz) |
| `npm run test:load` | Emülatörde yük testi (Java gerekir) |
| `npm run export:events` | Araştırma olaylarını anonim CSV'ye aktarır |
| `npm run migrate:v2.1` | Eski veriyi v2.1 modeline taşır (bkz. docs/CANLIYA_ALMA.md 0a) |
| `cd tests/rules; npm test` | Güvenlik kuralı testleri (Java gerekir) |
