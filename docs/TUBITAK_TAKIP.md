# TÜBİTAK 2209-A Takip

**Proje:** StuZync: Yerli ve Milli Öğrenci İletişim ve Paylaşım Platformu
**Başvuru no:** 1919B012540786 · **Dönem:** 2025/1 · **Bütçe:** 9.000 TL (Hizmet Alımı)

**Araştırma sorusu:** Yerli ve bütünleşik bir dijital öğrenci platformu, üniversite öğrencilerinin akademik bilgi paylaşımını ve topluluk etkileşimini ölçülebilir biçimde artırabilir mi?

## Alt hedefler ve durum

| # | Öneri formundaki alt hedef | Durum | Kod |
|---|---|---|---|
| 1 | Üniversite kimliğine dayalı güvenli doğrulama | ✅ Tamamlandı | `src/app/(auth)`, `src/lib/edu.ts`, `firestore.rules` |
| 2 | Sınıf/topluluk grupları için mesajlaşma ve medya paylaşımı | ✅ Tamamlandı (mesajlaşma + dosya paylaşımı) | `src/app/(app)/groups`, `src/lib/groups.ts`, `src/lib/files.ts`, `storage.rules` |
| 3 | Duyuru, etkinlik ve etkileşim modülleri | ✅ Tamamlandı (duyurular, etkinlikler + katılım, birleşik akışlar) | `src/lib/announcements.ts`, `src/app/(app)/announcements`, `src/app/(app)/events` |
| 4 | Bileşenlerin güvenli ve ölçeklenebilir platformda bütünleştirilmesi | 🟢 Kod tamam: profil, onay yönetimi, hesap silme (KVKK), mobil menü, TR/EN, güvenlik başlıkları, hata sayfaları, yük testi betiği. Kalan: Blaze + canlıya alma + yük testini çalıştırma | `docs/CANLIYA_ALMA.md`, `scripts/load-test.mjs`, `next.config.ts` |
| + | **Güvenlik ek modülü:** Çok katmanlı içerik denetimi (kelime filtresi, bildir + moderatör paneli, yapay zeka ile görsel/metin taraması) | 🟢 Kod tamam; yapay zeka katmanı Blaze sonrası açılır | `src/lib/moderation`, `src/app/(app)/moderation`, `functions/` |
| + | **Ek modül:** Kampüs akışı (gönderi, beğeni, yorum) | ✅ Tamamlandı | `src/lib/posts.ts`, `src/app/(app)/feed` |

## Ölçüm planı (pilot)

- **Nicel:** `events` koleksiyonundaki kullanım olayları (onaylı kullanıcılar).
- **Nitel/anket:** Pilot öncesi ve sonrası anket (bilgi paylaşımı, iletişim verimliliği, memnuniyet).
- **Etik kurul:** Pilot başlamadan önce onay alınmalı. Anket ve onam taslağı: `docs/PILOT_ANKETI.md`.
- **Veri dışa aktarma:** `npm run export:events` (takma adlı CSV; onayı geri çekenler otomatik çıkarılır).

## Mali kurallar (hatırlatma)

- Faturalar **yürütücü adına, TC kimlik no ile** ve destek başlangıcından sonraki tarihli olmalı.
- Sadece onaylı bütçe kalemine (Hizmet Alımı) harcama yapılır, değişiklik için danışmanın yazılı onayı gerekir.
- Harcama belgeleri 10 yıl saklanır.
- Sonuç raporu ve belgeler, destek kararından itibaren **12 ay** içinde e-BİDEB'e yüklenir.
- Tüm çıktılarda (bildiri, sunum, rapor) TÜBİTAK desteği belirtilir.

## Değişiklik notu

Öneri formunda Node.js + Express ayrı backend ve PostgreSQL analitik veritabanı öngörülmüştü. v2'de iş mantığı Firebase güvenlik kuralları ve Next.js ile sağlandı, analitik veriler `events` koleksiyonunda toplanıyor. Bu değişiklik sonuç raporunda gerekçesiyle belirtilmeli (daha az bakım yükü, daha güçlü sunucu taraflı erişim kontrolü).
