import Foundation

// Sunucunun /widgets/summary cevabı. Alanların çoğu opsiyonel: sunucu yeni alan eklese de eski uygulama çökmez.

struct Summary: Codable {
    var generatedAt: String?
    var me: String
    var partner: String
    var cats: [String: CatInfo]?
    var poke: PokeInfo?
    var location: LocationInfo?
    var steps: StepsInfo?
    var food: FoodInfo?
    var pet: PetInfo?
    var films: FilmsInfo?
    var photos: DayPhotos?
    var status: StatusPair?
    var home: HomeStyle?
    var water: WaterInfo?
    var battery: [String: BatteryInfo?]?

    func name(_ u: String) -> String { cats?[u]?.name ?? (u == "asya" ? "Asya" : "Yasin") }
}

struct CatInfo: Codable {
    var name: String
    var weights: [String: Weight]?
    var scene: [String: String]?
    var images: [String: String]?
}
struct Weight: Codable { var value: Double?; var fat: Double?; var label: String? }

struct PokeInfo: Codable {
    struct Last: Codable { var kind: String; var created_at: String?; var text: String? }
    var lastIn: Last?
    var unseen: Int?
}

struct LocationInfo: Codable {
    struct Who: Codable { var user: String; var known: Bool; var hidden: Bool?; var lat: Double?; var lng: Double?; var district: String?; var updatedAgoMin: Int? }
    struct Distance: Codable { var km: Double?; var together: Bool?; var hidden: Bool? }
    var partner: Who?
    var distance: Distance?
}

struct StepsInfo: Codable { var today: [String: Int]?; var leader: String? }

struct FoodInfo: Codable {
    struct Row: Codable { var kind: String; var n: Int }
    var today: [String: [Row]]?
    func count(_ u: String) -> Int { today?[u]?.reduce(0) { $0 + $1.n } ?? 0 }
    func ordered(_ u: String) -> Bool { today?[u]?.contains { $0.kind == "siparis" } ?? false }
}

struct PetInfo: Codable {
    var name: String?
    var hunger: Double?
    var happiness: Double?
    var energy: Double?
    var mood: String?
    var scene: String?
    /// Sunucudaki "hunger" alanı aslında tokluk: mama ile artar, zamanla azalır
    var fullness: Double { max(0, min(100, hunger ?? 50)) }
    var isHungry: Bool { (hunger ?? 100) < 30 }
}

struct Film: Codable, Hashable {
    var slug: String
    var title: String?
    var name: String?
    var year: Int?
    var runtime: Int?
    var poster_url: String?
    var reasons: [String]?
    var displayTitle: String { title ?? name ?? slug }
}
struct LastNight: Codable, Hashable { var slug: String; var name: String; var watched_date: String?; var asya: Double?; var yasin: Double?; var poster_url: String? }
struct Crossover: Codable, Hashable { var slug: String; var name: String; var poster_url: String?; var rating: Double?; var seen_by: String? }
struct RaceSide: Codable, Hashable { var films: Int; var label: String? }
struct Race: Codable, Hashable { var asya: RaceSide; var yasin: RaceSide; var leader: String?; var gap: Int? }
struct FilmsInfo: Codable { var today: Film?; var tonight: Film?; var lastNight: LastNight?; var crossover: [Crossover]?; var race: Race? }

extension String {
    /// "Primetime (2026)" -> "Primetime"
    var withoutYear: String { replacingOccurrences(of: #"\s*\(\d{4}\)$"#, with: "", options: .regularExpression) }
}
extension PokeInfo.Last {
    var minutesAgo: Int? {
        guard let s = created_at, let d = ISO8601DateFormatter.flexible.date(from: s) else { return nil }
        return max(0, Int(Date().timeIntervalSince(d) / 60))
    }
}

struct Exam: Codable, Identifiable, Hashable {
    var id: Int
    var user: String
    var title: String
    var at: String
    var date: Date? { ISO8601DateFormatter.flexible.date(from: at) }
}

struct PairResult: Codable { var user: String; var name: String; var partner: String; var token: String }

extension ISO8601DateFormatter {
    static let flexible: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]; return f
    }()
}

enum FoodKind: String, CaseIterable, Identifiable {
    case ev, disarida, siparis, tatli, atistirmalik, kahve
    var id: String { rawValue }
    var title: String {
        switch self {
        case .ev: "Evde/yurtta"
        case .disarida: "Dışarıda"
        case .siparis: "Sipariş"
        case .tatli: "Tatlı"
        case .atistirmalik: "Atıştırmalık"
        case .kahve: "Kahve/çay"
        }
    }
    var lokma: String {
        switch self {
        case .ev: "0,8"
        case .disarida: "1,2"
        case .siparis: "1,5"
        case .tatli: "1,2"
        case .atistirmalik: "0,6"
        case .kahve: "0,3"
        }
    }
}

enum PokeKind: String, CaseIterable, Identifiable {
    case durt, op, saril, ozledim, aciktim, seviyorum
    var id: String { rawValue }
    var title: String {
        switch self {
        case .durt: "Dürt"
        case .op: "Öp"
        case .saril: "Sarıl"
        case .ozledim: "Özledim"
        case .aciktim: "Acıktım"
        case .seviyorum: "Seni seviyorum"
        }
    }
}

// MARK: - Haber ver

enum StatusKind: String, CaseIterable, Identifiable {
    case uyuyorum, uyandim, okula_gidiyorum, okuldan_donuyorum, eve_geldim, yemek, film, diger
    var id: String { rawValue }
    /// SF Symbol (emoji yok, hep simge)
    /// tasarımdaki ince çizgi simgeler
    var outline: String {
        switch self {
        case .uyuyorum: "moon"
        case .uyandim: "sun.max"
        case .okula_gidiyorum: "book.closed"
        case .okuldan_donuyorum: "figure.walk"
        case .eve_geldim: "house"
        case .yemek: "fork.knife"
        case .film: "film"
        case .diger: "pencil"
        }
    }
    var symbol: String {
        switch self {
        case .uyuyorum: "moon.zzz.fill"
        case .uyandim: "sun.max.fill"
        case .okula_gidiyorum: "book.fill"
        case .okuldan_donuyorum: "figure.walk"
        case .eve_geldim: "house.fill"
        case .yemek: "fork.knife"
        case .film: "film.fill"
        case .diger: "pencil"
        }
    }
    var title: String {
        switch self {
        case .uyuyorum: "Uyuyorum"
        case .uyandim: "Uyandım"
        case .okula_gidiyorum: "Okula gidiyorum"
        case .okuldan_donuyorum: "Okuldan dönüyorum"
        case .eve_geldim: "Eve/yurda geldim"
        case .yemek: "Yemek yiyeceğim"
        case .film: "Film izliyorum"
        case .diger: "Diğer"
        }
    }
    /// Üçüncü şahıs: "Asya okula gidiyor"
    var third: String {
        switch self {
        case .uyuyorum: "uyuyor"
        case .uyandim: "uyandı"
        case .okula_gidiyorum: "okula gidiyor"
        case .okuldan_donuyorum: "okuldan dönüyor"
        case .eve_geldim: "eve/yurda vardı"
        case .yemek: "yemek yiyecek"
        case .film: "film izliyor"
        case .diger: ""
        }
    }
}

struct StatusInfo: Codable, Hashable {
    var user: String
    var kind: String
    var emoji: String?
    var label: String?
    var text: String?
    var district: String?
    var agoMin: Int?
    var fresh: Bool?

    var symbol: String { StatusKind(rawValue: kind).map { $0 == .diger ? "text.bubble.fill" : $0.symbol } ?? "text.bubble.fill" }

    /// "Asya okula gidiyor" / "Asya: Kütüphanedeyim" (simge ayrıca gösterilir)
    func headline(_ name: String) -> String {
        guard let k = StatusKind(rawValue: kind), k != .diger else { return "\(name): \(text ?? label ?? "")" }
        return "\(name) \(k.third)"
    }
    /// İsimsiz kısa hali: "Okula gidiyor" / "Kütüphanedeyim"
    var short: String {
        guard let k = StatusKind(rawValue: kind), k != .diger else { return text ?? label ?? "" }
        let t = k.third
        return t.prefix(1).uppercased(with: Locale(identifier: "tr_TR")) + t.dropFirst()
    }
    var detail: String {
        var parts: [String] = []
        if let d = district { parts.append(d) }
        if let a = agoMin { parts.append(a < 1 ? "şimdi" : a < 60 ? "\(a) dk önce" : a < 1440 ? "\(a / 60) sa önce" : "dün") }
        return parts.joined(separator: " · ")
    }
}

struct StatusPair: Codable, Hashable { var me: StatusInfo?; var partner: StatusInfo? }


// Su sayacı (bardak) ve pil
struct WaterInfo: Codable {
    struct Who: Codable { var glasses: Int; var lastAgoMin: Int?; var nudgedAgoMin: Int? }
    var goal: Int
    var asya: Who?
    var yasin: Who?
    func of(_ u: String) -> Who? { u == "asya" ? asya : yasin }
}
struct BatteryInfo: Codable {
    var level: Int
    var charging: Bool
    var agoMin: Int?
    var label: String {
        let a = agoMin ?? 0
        let t = a < 2 ? "" : a < 60 ? " · \(a) dk" : a < 1440 ? " · \(a / 60) sa" : " · eski"
        return "%\(level)" + (charging ? " şarjda" : "") + t
    }
}
