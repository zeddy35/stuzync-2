# StuZync Marka Kimliği: "Ege Turkuazı"

Akıllı, sakin, yerel ama modern. Aydın'da doğan, kalabalık mavi/mor uygulamalardan ayrışan bir kimlik.

## Renkler

| Rol | Açık tema | Koyu tema | Kullanım |
|---|---|---|---|
| Ana renk (brand) | `#0F766E` | `#2DD4BF` | Butonlar, linkler, ikonlar, logo |
| Ana renk koyu | `#115E59` | `#5EEAD4` | Hover durumları |
| Ana renk yumuşak | `#E6F2F0` | `#123A35` | İkon arka planları, seçili satırlar |
| Vurgu (accent) | `#F59E0B` | `#FBBF24` | Küçük vurgular, rozetler, logo noktası |
| Zemin | `#F7F7F2` | `#0C1513` | Sayfa arka planı |
| Yüzey | `#FFFFFF` | `#13201D` | Kartlar, formlar |
| Metin | `#12201E` | `#E8F0EE` | Ana metin |
| İkincil metin | `#5B6B68` | `#93A5A1` | Açıklamalar |
| Çizgi | `#E4E4DC` | `#22322F` | Kenarlıklar |

### Kurallar

- **Amber (vurgu) asla metin rengi olarak kullanılmaz**; beyaz üzerinde okunabilirlik yetersiz. Sadece arka plan, nokta, alt çizgi gibi süslerde.
- Butonlarda ana renk üzerine her zaman `brand-foreground` kullanılır (açıkta beyaz, koyuda koyu turkuaz).
- Turkuaz `#0F766E` beyaz zeminde WCAG AA metin kontrastını sağlar.

## Tipografi

| Rol | Font | Nerede |
|---|---|---|
| Başlık (display) | **Bricolage Grotesque** | h1, h2, h3, logo |
| Metin | **Inter** | Gövde metni, formlar, butonlar |

- İkisi de Türkçe karakterleri (ğ, ş, ı, İ, ç, ö, ü) tam destekler.
- Fontlar `@fontsource-variable` paketleriyle kendi sunucumuzdan yüklenir; kullanıcı verisi Google'a gitmez.
- Başlıklarda harf aralığı `-0.02em`.

## Logo

**Yazı logo:** "Stu" + **yıldırım şeklinde amber Z** + "ync", Bricolage Grotesque ExtraBold. Z harfi her zaman amber, diğer harfler metin rengindedir.

**Kare ikon:** Turkuaz yuvarlatılmış kare içinde amber yıldırım Z. Favicon, uygulama ikonu ve sosyal medya profil görseli için.

Dosyalar: `public/logo.svg`, `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png`. Kodda: `<Wordmark />`, `<LogoMark />` (`src/components/logo.tsx`).

## Kodda

Tüm değerler `src/app/globals.css` içinde CSS değişkeni olarak tanımlı. Tailwind sınıfları: `bg-brand`, `text-brand`, `bg-brand-soft`, `bg-accent`, `text-muted`, `border-line`, `font-display` vb. Yeni renk eklemek yerine bu tokenları kullan.
