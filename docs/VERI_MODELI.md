# Veri Modeli

| Koleksiyon | Açıklama | Kim okur | Kim yazar |
|---|---|---|---|
| `users/{uid}` | Öğrenci profili (ad, üniversite, araştırma onayı, arama anahtarları `searchKeys`). **E-posta burada değil** | Aynı üniversitedeki doğrulanmış öğrenciler | Sadece kendisi |
| `users/{uid}/private/account` | Gizli hesap bilgisi: e-posta | Kendisi, kendi üniversitesinin moderatörü, yönetici | Sadece kendisi (kayıtta bir kez) |
| `restrictions/{e-posta}` | Kısıt kaydı: ban (`banned`) ve isim kilidi (`nameLocked`, `lockedName`). E-postaya bağlı olduğu için profil ya da hesap silinip yeniden açılınca da sürer | Kendisi, kendi üniversitesinin moderatörü, yönetici | Moderatör / yönetici (kendisi hariç) |
| `blocks/{engelleyen__engellenen}` | Engelleme: iki taraf birbirine DM atamaz, yorum yapamaz, takip edemez; akışta birbirini görmez | İki taraf | Engelleyen oluşturur ve kaldırır |
| `groups/{groupId}` | Sınıf (`class`) veya topluluk (`community`) grubu. `memberCount` üye sayacı | Aynı üniversitedeki doğrulanmış öğrenciler | Kurucu; sayaç sadece gerçek üyelikle ±1 değişir |
| `groups/{groupId}/members/{uid}` | Üyelik (`uid`, `university`, `joinedAt`). Kişinin tüm üyelikleri `collectionGroup('members')` ile okunur | Aynı üniversitedeki doğrulanmış öğrenciler | Kişi kendini ekler/çıkarır (açık katılım), kurucu çıkarır; onaylı katılımda Cloud Functions ekler |
| `groups/{groupId}/messages/{id}` | Grup mesajları | Sadece grup üyeleri | Sadece üyeler, kendi adına |
| `groups/{groupId}/files/{id}` | Paylaşılan dosyanın meta verisi (ad, boyut, tür, yükleyen). Dosyanın kendisi Storage'da `groups/{groupId}/{id}` | Sadece grup üyeleri | Üyeler yükler, sadece yükleyen siler |
| `groups/{groupId}/announcements/{id}` | Grup duyurusu (başlık, metin) | Sadece grup üyeleri | Sadece grup sahibi |
| `groups/{groupId}/events/{id}` | Kampüs etkinliği (ad, tarih, yer, katılımcılar) | Sadece grup üyeleri | Sahip oluşturur; üyeler sadece kendini katılımcı ekler/çıkarır |
| `groups/{groupId}/channels/{id}` | Topluluk içindeki alt grup (kanal): ad, açıklama, fotoğraf, "sadece yöneticiler yazar" ayarı. Mesajları `channels/{id}/messages` altında | Grup üyeleri | Kurucu ve grup yöneticileri |
| `users/{uid}/notifications/{id}` | Bildirim (beğeni, yorum, duyuru, etkinlik, yöneticilik). İçerik değil, kısa özet | Sadece kendisi | **Sadece Cloud Functions**; kişi okundu yapar ya da siler |
| `follows/{takipçi__hedef}` | Takip: hedef bir kişi (uid), resmi hesap (`stuzync`) ya da topluluk (`group:{id}`). Karşılıklı takip = "bağlantı". Topluluk takipçisi üye olmadan duyuru ve etkinlikleri okur | Aynı üniversite | Takip eden kendi adına oluşturur ve siler |
| `conversations/{a_b}` | Birebir mesajlaşma (DM): üyeler, son mesaj özeti, okundu zamanları. Mesajlar `messages` alt koleksiyonunda | **Sadece iki taraf** (moderatör ve yönetici dahil kimse okuyamaz) | Sadece iki taraf |
| `clientErrors/{id}` | Hata takibi: tarayıcı hata mesajı, iz, sayfa yolu (içerik yok) | Sadece yönetici | Giriş yapmış herkes (kendi adına) |
| `posts/{id}` | Kampüs akışı gönderisi (metin, beğenenler, yorum sayısı) | Aynı üniversitedeki doğrulanmış öğrenciler | Herkes kendi adına; beğenide sadece kendini ekler/çıkarır; yorum sayacı sadece aynı işlemde eklenen/silinen yorumla (`lastCommentId`) değişir |
| `posts/{id}/comments/{id}` | Gönderi yorumları | Aynı üniversitedeki doğrulanmış öğrenciler | Herkes kendi adına, sadece kendi yorumunu siler |
| `reports/{reporterId__hedef}` | Kullanıcı ya da yapay zeka bildirimi (hedef yolu, sebep, not, durum, kaynak `user`/`ai`) | Sadece aynı üniversitenin moderatörleri | Öğrenci kendi adına bir kez oluşturur; moderatör kapatır. Yapay zeka kayıtları `ai__hedef` kimliğiyle Cloud Functions yazar |
| `admins/{uid}` | Platform yöneticisi (proje yürütücüsü) | Sadece kendisi | **Kimse** (sadece Firebase Console) |
| `moderators/{uid}` | Moderatör yetkisi (`{ university: "adu" }`) | Kendisi ve yönetici | Yönetici paneli ya da Firebase Console |
| `events/{id}` | Araştırma için anonim kullanım olayları | Sadece yönetici (kullanım grafiği) ve dışa aktarım | Sadece onay veren kullanıcı, kendi adına |

## Gizlilik ilkeleri

- `events` koleksiyonu **mesaj içeriği tutmaz**. Sadece olay türü, kullanıcı kimliği, (varsa) grup kimliği ve zaman.
- Araştırma onayı kayıt sırasında **isteğe bağlıdır** ve profilden geri çekilebilir (`researchConsent`).
- Analiz öncesinde `uid` değerleri takma adlarla değiştirilerek anonimleştirilir.

## Olay türleri (`events.type`)

| Tür | Ne zaman |
|---|---|
| `session_start` | Öğrenci panele girdiğinde (oturum başına 1) |
| `group_created` | Grup oluşturulduğunda |
| `group_joined` | Gruba katılındığında |
| `message_sent` | Mesaj gönderildiğinde |
| `file_shared` | Dosya/not paylaşıldığında |
| `announcement_viewed` | Duyuru görüntülendiğinde |
| `event_rsvp` | Etkinliğe katılım bildirildiğinde |
| `post_created` | Akışta gönderi paylaşıldığında |
| `post_liked` | Gönderi beğenildiğinde |
| `comment_created` | Gönderiye yorum yapıldığında |

## Dosya kuralları

- En fazla **20 MB**; izinli türler: PDF, PNG/JPEG/WebP/GIF, TXT, ZIP, Word/Excel/PowerPoint.
- Sınırlar hem istemcide (`src/lib/files.ts`) hem `storage.rules` ve `firestore.rules` içinde sunucu tarafında uygulanır.

## Moderasyon alanları

| Alan | Nerede | Anlamı |
|---|---|---|
| `official` | `users` | "StuZync ekibi" rozeti. Sadece Firebase Console'dan verilir. |
| `pinned` | `posts` | Ana sayfanın en üstüne sabitler. Sadece Firebase Console'dan verilir. |
| `photoURL` | `users` | Yapay zeka onaylı profil fotoğrafı. Sadece Cloud Functions yazar; öğrenci ve moderatör kaldırabilir. |
| `banned` | `restrictions` (asıl), `users` (görüntü) | `true` ise kullanıcı okuyabilir ama hiçbir şey yazamaz/yükleyemez. Banlı kişi profilini silip yeniden açamaz. Sadece moderatör / yönetici değiştirir. |
| `nameLocked` | `restrictions` (asıl), `users` (görüntü) | Kimlik taklidinde moderatörün düzelttiği isim kilitlenir; yeni profilde de `lockedName` zorunlu. |
| `hidden` | `posts`, `comments` | `true` ise sadece yazarı ve moderatör görür. Yeni içerik `false` ile oluşturulmak zorunda. |
| `moderation` | `groups/*/files` | Görseller `pending` başlar, yapay zeka `approved` ya da `rejected` yapar. Diğer dosyalar `none`. Bekleyen/reddedilen görseli sadece yükleyen görür. |

Denetim katmanları:

1. **Kelime filtresi:** `src/lib/moderation/word-filter.ts` (istemci) ve `firestore.rules` içindeki `clean()` (sunucu). Küfür/hakaret içeren ad, gönderi, yorum, mesaj, duyuru ve dosya adı kaydedilemez.
2. **Bildir + moderatör paneli:** Her içerikte bayrak butonu, `/moderation` sayfasında gizle/sil/kısıtla/yoksay.
3. **Yapay zeka (Blaze sonrası):** `functions/index.js`. Görseller Cloud Vision SafeSearch, metinler Gemini ile taranır. Özel grup mesajları taranmaz.

## Grup yetkileri

| Rol | Nasıl olunur | Yetkiler |
|---|---|---|
| Kurucu (`ownerId`) | Grubu açan kişi | Her şey: ad, açıklama, fotoğraf, yönetici atama (en fazla 10), üye çıkarma |
| Yönetici (`adminIds`) | Kurucu atar | Duyuru ve etkinlik paylaşma, kanal açma/düzenleme/silme, kanal fotoğrafı, grup içindeki mesajları silme |
| Üye (`members/{uid}`) | Kendisi katılır (onaylı grupta yönetici onaylar) | Mesaj yazma (sadece-yönetici kanalları hariç), dosya paylaşma, etkinliğe katılım |

Yönetici yetkisi her işlemde üyelikle birlikte kontrol edilir: üyelikten çıkan kişinin yöneticiliği de biter.

Topluluk ve kanal fotoğrafları `group-photos/` altında; profil fotoğrafı gibi yapay zeka onayından sonra yayına girer.

## Spam sınırı ve etiketleme

- **Spam sınırı:** 1 dakikada 5'ten, 1 saatte 30'dan fazla gönderi/yorum atan hesabın fazla içerikleri Cloud Functions tarafından otomatik gizlenir ve moderatöre "spam" bildirimi düşer (`throttlePost`, `throttleComment`).
- **@etiketleme:** Gönderi ve yorumlarda `mentions: [{uid, name}]` (en fazla 10). Etiketlenen kişiye bildirim gider (sadece aynı üniversitedeyse).

## Hesap silme (KVKK)

Öğrenci Ayarlar > Hesabı sil ile hesabını siler. Profil belgesi silinince `cleanupUser` (Cloud Functions):

- **Siler:** profil fotoğrafları, deneyimler, bildirimler, gizli hesap belgesi, akış gönderileri (ekleriyle), takip ve engel kayıtları, beğeni/tepkiler, araştırma olayları, hata kayıtları, Auth hesabı.
- **Anonimleştirir:** grup/kanal/DM mesajları, yorumlar, duyurular ve dosya kayıtları (yazar "Silinmiş kullanıcı" olur; grubun ortak geçmişi bozulmaz).
- **Üyelikler:** kişi gruplardan çıkar. Kurucusu olduğu grup, üye olan bir yöneticiye yoksa en eski üyeye devredilir; başka üye yoksa grup silinir.
- **Korur:** `restrictions/{e-posta}` (ban aynı e-postayla yeniden kayıtta sürer).

## Arama

Kişiler `searchKeys` (ad kelimelerinin önekleri) üzerinden sunucuda aranır; kampüsün tüm kullanıcıları tarayıcıya indirilmez. Gruplar ve son 200 gönderi pilot ölçeğinde tarayıcıda süzülür.
