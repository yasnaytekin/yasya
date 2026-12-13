# Yasya sunucusu

İki kişilik çift uygulamasının arka ucu. Hiç npm bağımlılığı yok, Node 22.5+ (yerleşik `node:sqlite`) yeter.

```
server/
  app.js                 başlangıç dosyası (cPanel "Application startup file")
  src/core.js            ayarlar, SQLite, saat (Europe/Istanbul)
  src/http.js            küçük router + Bearer token
  src/push.js            APNs (bildirim + WidgetKit push) ve FCM HTTP v1
  src/cats.js            film / yemek / yürüyüş kiloları, kedi profilleri, otomatik durum
  src/pet.js             ortak yavru
  src/geo.js             mesafe, semt bulma (API yok)
  src/routes/            social.js · life.js · media.js
  db/*.sql               tablolar (açılışta otomatik kurulur)
  scripts/pair.js        eşleştirme kodu üretir
  scripts/sync-letterboxd.js   RSS senkronu (cron)
  scripts/tick.js        periyodik işler (cron)
  scripts/smoke-test.js  uçtan uca test (veritabanının kopyasında)
```

## Yerelde çalıştır

```bash
cd server
cp .env.example .env        # PUSH_DRY_RUN=1 yap, anahtarlar şimdilik gerekmez
node scripts/smoke-test.js  # 48 test
node app.js                 # http://localhost:3000
node scripts/pair.js        # asya: K7M2QX  yasin: P4T9WD
```

Kedi stüdyosu: `http://localhost:3000/studio`

## cPanel'e kurulum

1. Repoyu sunucuya çek (cPanel > Git Version Control, ya da `git clone`). Kök klasör `assets/` ve `server/` içermeli.
2. cPanel > **Setup Node.js App** > Create:
   - Node.js version: **22.x** (22.5 ve üstü)
   - Application root: `yasya/server`
   - Application URL: `api.alanadin.com` ya da `alanadin.com/yasya`
   - Application startup file: `app.js`
3. `server/.env` dosyasını oluştur, `secrets/` klasörüne `.p8` ve Firebase JSON dosyalarını koy (Dosya Yöneticisi ile; GitHub'a koyma).
4. `server/data/yasya.db` dosyasını yükle (Letterboxd verisi içinde). Yoksa boş başlar, `import-*.js` ile doldurulur.
5. "Restart" ile başlat, `https://.../` adresi `{"app":"yasya","ok":true}` dönmeli.
6. cPanel > **Cron Jobs** (Node yolunu "Setup Node.js App" ekranındaki "source ... activate" satırından al):
   ```
   */20 * * * *  cd ~/yasya/server && ~/nodevenv/yasya/server/22/bin/node scripts/sync-letterboxd.js
   */10 * * * *  cd ~/yasya/server && ~/nodevenv/yasya/server/22/bin/node scripts/tick.js
   ```
7. Terminalde `node scripts/pair.js` ile kodları al, telefonlarda gir.

HTTPS şart: cPanel > SSL/TLS Status > AutoSSL.

## Giriş

`POST /auth/pair {code}` → `{user, partner, token}`. Sonraki her istek: `Authorization: Bearer <token>`.
SVG resimlerde başlık eklenemiyorsa `?t=<token>` da olur.

## API

| Ne | İstek | Not |
|---|---|---|
| Ben | `GET /me` | |
| Push adresi | `POST /devices {token, kind: apns\|apns_widget\|fcm, env}` | iOS'ta hem bildirim hem widget push token'ı gönder |
| Uygulama açıldı | `POST /activity` | uyku durumunu doğru hesaplamak için |
| Sessiz saatler | `PUT /me/quiet {on, start:"00:30", end:"08:30"}` | o arada gelen dürtmeler sabah özetlenir |
| **Dürt** | `POST /poke {kind}` | `durt op saril ozledim aciktim eve_gel` · `GET /poke/kinds` |
| Dürtme geçmişi | `GET /pokes`, `POST /pokes/seen` | |
| **Yemek** | `POST /food {kind, place?, amount?, note?}` | `ev disarida siparis tatli atistirmalik kahve` · `GET /food/kinds` |
| Yemek sil / liste | `DELETE /food/:id`, `GET /food?days=7` | |
| Yemek istatistiği | `GET /food/stats?days=7` | kim kaç, harcama, en çok yer, en obur, birlikte yenen öğün, günlük seri |
| **Adım** | `POST /steps {steps, day?, source?}` | günün toplamı; geri düşmez (`force: true` hariç) |
| Adım yarışı | `GET /steps?days=7` | |
| **Konum** | `POST /location {lat, lng, accuracy}` | semt, mesafe, birlikte-ziyaret algılama |
| Gizle / canlı | `POST /location/hide {minutes}`, `POST /location/live {minutes}` | 0 = kapat |
| Konumlar | `GET /location` | |
| **Harita** | `GET /map` | ikiniz + pinler + birlikte gidilen yerler |
| Buraya gidelim | `POST /places {name, lat, lng, note}`, `PATCH /places/:id {status}`, `DELETE /places/:id`, `GET /places?status=` | `gidilecek gittik begenmedik`; birlikte gidince otomatik "gittik" |
| Gidilen yerler | `GET /visits`, `PATCH /visits/:id {name}` | |
| **Ortak yavru** | `GET /pet`, `POST /pet/feed\|play\|pet`, `PUT /pet {name, fur, eyes}`, `GET /pet.svg` | |
| **Kediler** | `GET /cats/:who` | üç ayrı kilo + her sayacın durumu |
| Kedi resmi | `GET /cats/:who/film.svg`, `food.svg`, `steps.svg` (`?scene=` isteğe bağlı) | |
| Kedi ayarları | `PUT /cats/me/profile {fur, eyes, outfit, hat, face, neck}`, `GET /cats/options` | |
| Şu an ne yapıyorum | `POST /cats/me/state {scene, minutes}` | `normal` = otomatik |
| Sınavlar | `GET/POST /exams {title, at}`, `DELETE /exams/:id` | 3 gün kala final haftası, 1 gün kala diğerine hatırlatma |
| **Filmler** | `GET /films/tonight?max=130`, `/films/crossover`, `/films/last-night`, `/films/race`, `/films/review`, `/films/common` | |
| **Widget özeti** | `GET /widgets/summary` | widget'ların ihtiyaç duyduğu her şey tek istekte |

## Kedi kiloları (her sayaç ayrı)

| Sayaç | Neye bakar | İnce → şişman |
|---|---|---|
| Film | 2026 diary sayısı | Yavru 0 · Tosun 25 · Tombik 75 · Top 150 · Somun 250+ |
| Yemek | son 7 gün ağırlıklı porsiyon (sipariş 1,5 · dışarıda/tatlı 1,2 · ev 0,8 · atıştırmalık 0,6 · kahve 0,3) | Sıska ≤8 → Obez ≥30 |
| Yürüyüş | son 7 gün ortalama adım | Atlet 12.000+ → Koltuk patatesi ≤2.000 |

## Otomatik kedi durumu (öncelik sırasıyla)

1. Elle seçilen durum (süresi dolana kadar)
2. Gece 01–07 ve 1 saattir hareket yok → **uyku**
3. Son 10 dakikada dürtüldü → **özledim**
4. 3 gün içinde sınav → **final haftası**
5. Son 45 dakikada yemek → **yemek yiyor**
6. Bugün 12.000+ adım → **yarışı önde**
7. İkiniz aynı gün aynı filmi logladınız → **film gecesi** (6 saat, RSS senkronu ayarlar)

Yemek kedisi ayrıca 8 saattir yemek girilmediyse **acıktı** olur. Yürüyüş kedisi akşam 2.000 adımın altındaysa **küskün** olur.

## Ortak yavru

Açlık, mutluluk ve enerji saatte 4, 2 ve 3 puan azalır, gece enerji dolar. **Ölmez**, en kötü ihtimalle acıkır ya da küser.
Yemek kaydı +10 açlık · dürtme +2 mutluluk · film gecesi +30 mutluluk · her 1000 adım +2 enerji · birlikte bir yerde 20+ dk +25 mutluluk.
Uygulamadan da mama (+25), oyun (+20) ve sevme (+6) verilebilir.

## Push

Anahtarlar yoksa ya da `PUSH_DRY_RUN=1` ise hiçbir şey gönderilmez, `events` tablosuna `push_dry_run` olarak yazılır.

- **iOS:** her bildirimde ayrıca WidgetKit push gider (`apns-push-type: widgets`), widget'lar anında yenilenir.
- **Android:** her zaman yüksek öncelikli **veri** mesajı gider. Uygulamanın `FirebaseMessagingService`'i widget'ı yeniler ve bildirimi kedili ve titreşimli olarak kendisi çizer.

## Semt bulma

`data/istanbul-ilceler.geojson` (ilçe poligonları, `properties.name`) varsa onunla, yoksa ilçe merkezlerine en yakın ilçeyle bulunur. Sınıra yakın noktalarda yanılabilir, poligon dosyası eklenince düzelir.
