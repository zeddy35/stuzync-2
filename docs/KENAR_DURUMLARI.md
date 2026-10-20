# Kenar Durumları ve Bilinen Sınırlar

Sonuç raporundaki "test, güvenlik analizi ve iyileştirmeler" adımı için özet.

## Ele alınan durumlar

| Alan | Durum | Çözüm |
|---|---|---|
| Kayıt | Hesap açıldı ama profil yazılamadı (ağ koptu) | Doğrulanmış kullanıcı giriş yapınca profil varsayılanlarla otomatik oluşturulur (onay kapalı) |
| Kayıt | Tek harflik / 80+ karakter ad | İstemci + kural reddeder |
| E-posta | `ali@edu.tr`, `x@adu.edu.tr.evil.com`, `x@-.edu.tr`, boşluklu adres | Hepsi reddedilir; büyük harf ve baştaki/sondaki boşluk normalize edilir |
| Doğrulama | Bağlantıya başka sekmede/telefonda tıklandı | Doğrulama sayfası 5 sn'de bir sessizce kontrol eder, otomatik devam eder |
| Gizlilik | Başka üniversiteden öğrenci profilleri (e-posta) okumaya çalışır | Kural sadece aynı üniversiteye ve kendi profiline izin verir |
| Gruplar | "Katıl"a çift tıklama / zaten üyeyken katılma | Önce üyelik kontrol edilir, gereksiz yazma yapılmaz |
| Gruplar | Gruptan çıkarılan kullanıcının açık akışları | O grubun dinleyicisi sessizce düşer, diğer gruplar çalışmaya devam eder |
| Mesaj | Türkçe dışı klavyede (IME) Enter ile yanlışlıkla gönderme | Yazım tamamlanmadan Enter göndermez |
| Mesaj/gönderi | Boşluksuz çok uzun metin ekranı taşırır | Tüm kart ve balonlarda satır kırma |
| Dosya | Tarayıcı dosya türünü boş bildirir (bazı Windows/Office kurulumları) | Tür, uzantıdan çıkarılır |
| Dosya | 0 baytlık dosya, 20 MB üstü, izinsiz tür (`.exe`) | İstemci + Storage kuralı reddeder |
| Dosya | Yükleme bitti ama meta veri yazılamadı | Storage'daki dosya geri silinir (yetim dosya kalmaz) |
| Etkinlik | Geçmiş tarihe etkinlik | Tarih seçicide geçmiş kapalı; istemci + kural (1 saat tolerans) reddeder |
| Etkinlik | "Katılıyorum"a çift tıklama | Durum zaten aynıysa yazma yapılmaz |
| Akış | Beğeniye çift tıklama | Buton istek bitene kadar kilitli |
| Akış | Yorum sayacının negatife düşmesi | İstemci sayaç 0 ise azaltmaz; kural `>= 0` ister |
| Ayarlar | Ad alanı hatalıyken araştırma onayını kapatmak | Onay anahtarı ayrı kaydedilir; hata olursa eski haline döner |
| Bağlantı | İnternet koptu | Üstte uyarı çıkar; Firestore yazmaları bağlantı gelince gönderilir |
| Hesap silme | Yanlış şifre | Silme başlamadan durur, anlaşılır hata mesajı |

## Moderasyon

| Durum | Ne olur |
|---|---|
| Küfürlü ad, gönderi, yorum, mesaj, duyuru, dosya adı | İstemci uyarır; kuralı atlatmaya çalışan istek de sunucuda reddedilir |
| "0r0spu", "s.i.k.t.i.r", "siiiktir" gibi yazımlar | Normalleştirme (leet, nokta, harf tekrarı) ile yakalanır |
| "şikayet", "sikke", "Amina", "mkdir" | Yanlış alarm vermez (testli) |
| Aynı kişi aynı içeriği iki kez bildirir | İkinci bildirim kurallarca reddedilir, "zaten bildirdin" denir |
| Kısıtlanan (banned) kullanıcı | Okuyabilir, yazamaz/yükleyemez; üstte kırmızı uyarı görür |
| Başka üniversitenin moderatörü | Hiçbir bildirime ve içeriğe müdahale edemez |
| Moderatör kendini kısıtlamaya çalışır | Kurallarca reddedilir |
| Gizlenen gönderi/yorum | Akışta görünmez, yazarı ve moderatör görür |
| `hidden: true` ile gönderi oluşturma ya da kendi gizli gönderisini açma | Kurallarca reddedilir |

## Bilinen sınırlar (pilot için kabul edilebilir)

- **Hız sınırı (spam):** Cloud Functions ile uygulanır (dakikada 5, saatte 30 gönderi/yorum). Sınır yazma anında değil birkaç saniye sonra devreye girer; aşan içerik gizlenir. Grup ve özel mesajlarda sınır yok (gizlilik gereği içerikleri taranmaz).
- **Kelime filtresi atlatma:** Liste tabanlı filtre yaratıcı yazımları (ör. harf arasına emoji) kaçırabilir. Bunlar için 3. katman yapay zeka ve kullanıcı bildirimi var.
- **Yapay zeka yanılgısı:** Gemini nadiren masum içeriği gizleyebilir. Moderatör panelde "Yoksay" der; gizlenen gönderi için yazar içeriği görmeye devam eder. Yapay zeka hata verirse içerik açık kalır (kelime filtresi zaten çalışmıştır).
- **Görsel bekleme süresi:** Görseller taranana kadar (genelde birkaç saniye) sadece yükleyene görünür. Vision hata verirse görsel açılır ve moderatöre "elle kontrol" bildirimi düşer.
- **Özel mesajlar:** Gizlilik gereği yapay zeka ile taranmaz, sadece kelime filtresi ve kullanıcı bildirimi var.
- **Büyük gruplar:** Üyeler grup belgesinde dizi olarak tutulur. Birkaç bin üyeye kadar sorunsuz; daha büyük topluluklarda alt koleksiyona taşınmalı.
- **Çevrimdışı kalıcılık:** Sayfa yenilenirse kuyruktaki yazmalar kaybolabilir (IndexedDB önbelleği kapalı).
- **Silinen gönderinin yorumları:** Gönderi silinince yorumlar veritabanında kalır ama hiçbir yerden erişilemez. Toplu temizlik için Cloud Functions gerekir.
