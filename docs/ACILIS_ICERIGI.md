# Açılış İçeriği

Platform ilk açıldığında boş görünmesin diye **gerçek** içerikle doldurulur.
Sahte kullanıcı ya da sahte gönderi canlıya **konmaz**: pilot ölçümünü (TÜBİTAK) bozar ve
öğrencilerin güvenini zedeler. Tasarımı dolu görmek için sadece `npm run dev:demo` kullanılır.

## 1. Resmi hesap (StuZync ekibi rozeti)

1. Uygulamaya kendi hesabınla gir.
2. Firebase Console > Firestore > `users` > kendi belgen > **Add field**: `official` (boolean) = `true`.
3. Gönderilerinde ve profil kartında "StuZync ekibi" rozeti çıkar. Öğrenciler bu alanı kendileri veremez (kurallar engeller).

## 2. Sabitlenmiş hoş geldin gönderisi

Önce gönderiyi uygulamadan normal şekilde at, sonra Console'da `posts` > o gönderi > **Add field**: `pinned` (boolean) = `true`.
Sabitlenen gönderi ana sayfanın en üstünde durur (en fazla 3).

Önerilen metin:

> StuZync'e hoş geldin! 👋
>
> Burası ADÜ öğrencilerinin ders notlarını, sorularını ve kampüs haberlerini paylaştığı, TÜBİTAK 2209-A destekli yerli bir platform.
>
> Başlamak için:
> 1️⃣ Profil fotoğrafını ekle
> 2️⃣ Dersinin ya da kulübünün grubuna katıl (yoksa sen kur!)
> 3️⃣ İlk gönderini paylaş: bir soru, bir not, bir duyuru
>
> Bir hata ya da fikir görürsen bu gönderinin altına yaz, birlikte geliştirelim 💚

İkinci sabit gönderi (isteğe bağlı, topluluk kuralları):

> Kısa topluluk kuralları 🤝
> • Saygılı ol: hakaret ve nefret söylemi otomatik olarak engellenir.
> • Ders materyali paylaşırken telif hakkına dikkat et.
> • Uygun olmayan bir içerik görürsen 🚩 ile bildir, moderatörler inceler.

## 3. Hazır gruplar

Uygulamadan **Gruplar > Yeni grup** ile oluştur (sahibi sen olursun, duyuru ve etkinlik ekleyebilirsin):

| Grup | Tür |
|---|---|
| TEKNOFEST Kulübü ADÜ | Topluluk |
| AWS Student Builder Group ADÜ | Topluluk |
| Bilgisayar Mühendisliği 3. Sınıf | Ders grubu |
| Diferansiyel Denklemler | Ders grubu |
| Sayısal Devreler | Ders grubu |

Her gruba en az bir hoş geldin duyurusu ekle ki sağ sütun dolu görünsün.

## 4. Gerçek etkinlikler

Tarihleri kesinleşen gerçek etkinlikleri ilgili grubun **Etkinlikler** sekmesinden ekle (ör. kulüp tanışma toplantısı, Hackathon Aydın, Game Jam, AWS atölyesi). Sağ sütunda tarih rozetiyle görünürler.

## 5. Demo modu (sadece geliştirme)

```powershell
npm run dev:demo
```

Java 11+ gerekir. Bilgisayarda emülatörleri açar, örnek kullanıcı/grup/gönderi yükler ve uygulamayı başlatır.
Giriş: `demo1@ogr.adu.edu.tr` / `demo1234` (demo1..demo6). Canlı projeye hiçbir şey yazmaz.
