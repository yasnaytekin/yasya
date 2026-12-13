# Yasya · iOS

SwiftUI uygulaması ve WidgetKit widget'ları. Mac gerekmez: proje dosyasını XcodeGen üretir ve derleme GitHub Actions'ta yapılır.

## İçerik

- **App/**
  - Eşleştirme ekranı.
  - Sekmeler: Ana sayfa (dürtme, bugün özeti, yemek kaydı), Ajanda (aylık takvim, sınavlar, ay dönümleri), Mısır, Filmler (günün filmi, "bu akşam ne izlesek") ve Harita.
  - HealthKit'ten adım, önemli konum değişikliklerinde konum, APNs bildirim kaydı.
- **Widgets/**
  - Büyük Yasya widget'ı: adım, yemek, Mısır ve günün filmi bir arada. "+ Ev yemeği", "+ Sipariş" ve "Mama ver" butonları uygulamayı açmadan çalışır.
  - Küçük gün sayacı.
- **Shared/**: sunucu istemcisi, modeller, renkler, widget butonlarının AppIntent'leri.
- **Kedi resimleri**: sunucu SVG çizer. Uygulama bunları PNG'ye çevirip App Group'a koyar, widget oradan okur (`CatRenderer.swift`).

## Bir kerelik kurulum

### 1. Apple Developer › Identifiers

Paket kimlikleri farklı olacaksa `project.yml` ve `Shared/Config.swift` dosyalarını da düzenle.

- **App Group:** `group.com.yasin.yasya`
- **App ID:** `com.yasin.yasya`. Açılacak yetenekler: App Groups (yukarıdaki grubu seç), Push Notifications, HealthKit.
- **App ID:** `com.yasin.yasya.widgets`. Açılacak yetenek: App Groups.

### 2. App Store Connect

- Apps › yeni uygulama oluştur: adı Yasya, paket kimliği `com.yasin.yasya`.
- Users and Access › Integrations › App Store Connect API › yeni anahtar oluştur:
  - Rol: App Manager.
  - `.p8` dosyasını indir.
  - Key ID ve Issuer ID değerlerini not al.

### 3. GitHub › Settings › Secrets and variables › Actions

| Secret | Değer |
|---|---|
| `APPLE_TEAM_ID` | developer.apple.com › Membership sayfasındaki 10 karakterlik Team ID |
| `ASC_KEY_ID` | API anahtarının Key ID değeri |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8` | `.p8` dosyasının tüm içeriği (BEGIN/END satırları dahil) |

### 4. Sunucu tarafı push

Push için ayrı bir anahtar lazım:

- Developer › Keys › yeni anahtar › Apple Push Notifications service (APNs).
- Bu `.p8` dosyasını sunucuya koy.
- Sunucunun `.env` dosyasında şunları doldur: `APNS_KEY_PATH`, `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID=com.yasin.yasya`.

## Derleme

- **Otomatik kontrol:** `ios/` altında main dalına her push'ta imzasız derleme yapılır. Swift hatası varsa Actions'ta kırmızı yanar.
- **TestFlight:** Actions › iOS › Run workflow. Build numarası otomatik artar. 10–20 dakika sonra TestFlight'ta görünür.

## Eşleştirme

Sunucuda bir eşleştirme kodu üret:

```
node scripts/pair.js yasin
```

Uygulamayı ilk açtığında sunucu adresini ve bu kodu gir. Asya'nın kodu Android uygulaması için ayrı üretilecek.
