# Pilot Çalışması: Ölçüm Planı ve Anket Taslağı

> Etik kurul başvurusuna eklenecek taslaktır. Danışmanla (Arş. Gör. Merve Nur Aktan) birlikte son hali verilmelidir.

**Araştırma sorusu:** Yerli ve bütünleşik bir dijital öğrenci platformu, üniversite öğrencilerinin akademik bilgi paylaşımını ve topluluk etkileşimini ölçülebilir biçimde artırabilir mi?

## Tasarım

Tek grup, **ön test / son test** (pre-post) tasarımı + platform kullanım verileri.

| Aşama | Ne | Ne zaman |
|---|---|---|
| Ön anket | Aşağıdaki A bölümü | Pilot başlamadan önce |
| Pilot | StuZync'in 4-6 hafta kullanımı | |
| Kullanım verisi | `events` koleksiyonu, `npm run export:events` | Pilot boyunca, otomatik |
| Son anket | A bölümü (aynı maddeler) + B bölümü | Pilot bitiminde |
| Analiz | Ön/son karşılaştırması (eşleştirilmiş t testi veya Wilcoxon), kullanım ile değişim arasındaki ilişki | Pilot sonrası |

Ön ve son anketi eşleştirmek için katılımcı kendi belirlediği bir **rumuz** yazar (isim veya e-posta istenmez).

## Bilgilendirilmiş onam (özet)

- Katılım gönüllüdür; istediğin zaman ayrılabilirsin.
- Platformda araştırma onayı ayrıca isteğe bağlıdır ve Ayarlar'dan kapatılabilir; kapatıldığında önceki olayların da analizden çıkarılır.
- Mesaj ve gönderi içerikleri kaydedilmez; yalnızca olay türü ve zamanı takma adla analiz edilir.
- Sonuçlar yalnızca toplu olarak raporlanır.
- Topluluk güvenliği için herkese açık içerikler (gönderi, yorum, ad, duyuru, etkinlik, görsel) Google Cloud yapay zeka servisleriyle (Vision, Gemini; AB bölgesi) otomatik taranır. Bu tarama araştırma verisine eklenmez. Özel grup mesajları taranmaz.

## A. İletişim ve bilgi paylaşımı (ön ve son anket)

1 = Kesinlikle katılmıyorum · 5 = Kesinlikle katılıyorum

**Bilgi paylaşımı**
1. Ders notlarına ve kaynaklara ihtiyacım olduğunda kolayca ulaşabiliyorum.
2. Sınıf arkadaşlarımla ders materyali paylaşmak benim için kolay.
3. Paylaşılan ders bilgileri (not, ödev, sınav tarihi) düzenli bir yerde duruyor.

**Bilgi dağınıklığı** (ters puanlanır)
4. Önemli bir duyuruyu kaçırdığım oluyor.
5. Ders ve kulüp iletişimim çok fazla farklı uygulamaya dağılmış durumda.
6. Eski bir mesajı ya da dosyayı bulmak için uzun süre aramam gerekiyor.

**Topluluk etkileşimi**
7. Üniversitemdeki topluluk ve kulüplerin etkinliklerinden haberdar oluyorum.
8. Kampüs etkinliklerine katılmak için yeterli bilgiye sahibim.
9. Bölümümdeki diğer öğrencilerle iletişim kurmak benim için kolay.

**Güven ve gizlilik**
10. Kampüs iletişiminde kullandığım platformların kişisel verilerimi koruduğuna güveniyorum.

**Davranış (son 2 hafta)**
11. Ders amaçlı kaç farklı mesajlaşma grubunda aktiftin? (sayı)
12. Kaç kampüs etkinliğine katıldın? (sayı)

## B. Sadece son anket

**Sistem Kullanılabilirlik Ölçeği (SUS):** 10 maddelik standart ölçeğin Türkçe uyarlaması kullanılır (Brooke, 1996). 0-100 arası puan üretir; 68 üstü ortalamanın üzerinde kabul edilir.

**Açık uçlu**
1. StuZync'te en çok işine yarayan özellik hangisiydi? Neden?
2. Seni en çok zorlayan ya da eksik bulduğun şey neydi?
3. Pilot bittikten sonra kullanmaya devam eder miydin? Neden?

## Platform verisinden çıkarılacak göstergeler

| Gösterge | Kaynak |
|---|---|
| Haftalık aktif katılımcı | `weekly.csv` (`active_participants`) |
| Kişi başı mesaj, gönderi, yorum | `participants.csv` |
| Dosya paylaşımı sayısı | `file_shared` |
| Duyuru görüntüleme ve etkinlik katılımı | `announcement_viewed`, `event_rsvp` |
| Zaman içinde kullanımın değişimi | `weekly.csv` |
