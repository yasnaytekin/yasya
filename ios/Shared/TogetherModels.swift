import Foundation

// MARK: - Günün fotoğrafı

struct DayPhotos: Codable, Hashable {
    struct Shot: Codable, Hashable {
        var id: Int
        var posted: Bool
        var locked: Bool
        var caption: String?
        var url: String?
    }
    struct Moment: Codable, Hashable, Identifiable {
        var id: Int
        var kind: String
        var user: String
        var locked: Bool
        var url: String?
        var caption: String?
        var at: String
        var width: Int?
        var height: Int?
        var reactions: [Reaction]?
        var uid: String { "\(kind)-\(id)" }
    }
    struct Reaction: Codable, Hashable {
        var user: String
        var emoji: String?
        var e: String?
        var gif: String?
        var gifUrl: String?
    }
    var day: String
    var complete: Bool
    var asya: Shot?
    var yasin: Shot?
    var all: [Moment]?
    func of(_ u: String) -> Shot? { u == "asya" ? asya : yasin }
}

struct Album: Codable {
    struct Stats: Codable {
        struct Photos: Codable { var days: Int; var complete: Int }
        struct Stamp: Codable, Hashable { var district: String; var note: String? }
        struct ClubRow: Codable, Hashable { var title: String; var picker: String; var avg: Double? }
        struct Common: Codable, Hashable { var slug: String; var name: String }
        var photos: Photos
        var films: [String: Int]
        var steps: [String: Int]
        var food: [String: Int]
        var orders: [String: Int]
        var pokes: [String: Int]
        var meetups: Int
        var newDistricts: [Stamp]
        var club: [ClubRow]
        var commonFilms: [Common]
    }
    var month: String
    var days: [DayPhotos]
    var stats: Stats
}

// MARK: - Pasaport

struct Passport: Codable {
    struct District: Codable, Identifiable, Hashable {
        var id: String { district }
        var district: String
        var lat: Double
        var lng: Double
        var stamped: Bool
        var firstDay: String?
        var note: String?
        var visits: Int
    }
    var total: Int
    var stamped: Int
    var districts: [District]
}

// MARK: - Film kulübü

struct ClubRating: Codable, Hashable {
    var rated: Bool
    var locked: Bool?
    var rating: Double?
    var review: String?
    var cried: Bool?
}

struct ClubPick: Codable, Identifiable, Hashable {
    var id: Int
    var week: String
    var picker: String
    var slug: String?
    var title: String
    var year: Int?
    var poster_url: String?
    var note: String?
    var revealed: Bool
    var avg: Double?
    var diff: Double?
    var asya: ClubRating
    var yasin: ClubRating
    func of(_ u: String) -> ClubRating { u == "asya" ? asya : yasin }
}

struct Club: Codable {
    struct Next: Codable { var week: String; var picker: String }
    var week: String
    var picker: String
    var myTurn: Bool
    var current: ClubPick?
    var next: Next
    var history: [ClubPick]
}

struct ClubSearchHit: Codable, Identifiable, Hashable {
    var id: String { slug }
    var slug: String
    var name: String
    var year: Int?
    var poster_url: String?
    var watchlist: String?
    var seen: String?
}

struct Awards: Codable {
    struct Card: Codable, Hashable { var id: Int; var title: String; var year: Int?; var poster_url: String?; var picker: String; var asya: Double; var yasin: Double; var avg: Double }
    struct Person: Codable { var meanGiven: Double?; var pickAvg: Double?; var picks: Int; var cried: Int }
    struct List: Codable { var enCokAglatan: Card?; var enCokTartisilan: Card?; var enIyiSecim: Card?; var enKotuSecim: Card? }
    var year: String
    var count: Int
    var awards: List
    var people: [String: Person]
    var comert: String?
}

extension API {
    func photosToday() async throws -> DayPhotos { try await get("/photos/today") }
    func uploadPhoto(jpeg: Data, caption: String?, width: Int, height: Int) async throws -> DayPhotos {
        var b: [String: Any] = ["image": jpeg.base64EncodedString(), "width": width, "height": height]
        if let caption, !caption.isEmpty { b["caption"] = caption }
        return try JSONDecoder().decode(DayPhotos.self, from: try await raw("POST", "/photos", body: b))
    }
    struct ReactResult: Codable { var added: Bool; var reactions: [DayPhotos.Reaction] }
    func react(_ p: DayPhotos.Moment, emoji: String? = nil, gif: String? = nil) async throws -> ReactResult {
        var b: [String: Any] = ["kind": p.kind, "id": p.id]
        if let emoji { b["emoji"] = emoji }
        if let gif { b["gif"] = gif }
        return try JSONDecoder().decode(ReactResult.self, from: try await raw("POST", "/photos/react", body: b))
    }
    func deleteMoment(_ m: DayPhotos.Moment, day: String) async throws {
        if m.kind == "moment" { try await raw("DELETE", "/photos/m/\(m.id)") } else { try await raw("DELETE", "/photos/\(day)") }
    }
    func album(_ month: String) async throws -> Album { try await get("/album/\(month)") }
    /// Kimlik gerektiren resimler: AsyncImage başlık gönderemediği için token adrese eklenir
    func imageURL(_ path: String?) -> URL? {
        guard let path, let base = try? url(path), let t = Store.token else { return nil }
        var c = URLComponents(url: base, resolvingAgainstBaseURL: false)
        c?.queryItems = [URLQueryItem(name: "t", value: t)]
        return c?.url
    }

    func passport() async throws -> Passport { try await get("/passport") }
    func stamp(_ district: String, note: String?, day: String?) async throws -> Passport {
        var b: [String: Any] = ["district": district]
        if let note, !note.isEmpty { b["note"] = note }
        if let day { b["day"] = day }
        return try JSONDecoder().decode(Passport.self, from: try await raw("POST", "/passport", body: b))
    }

    func club() async throws -> Club { try await get("/club") }
    func clubSearch(_ q: String) async throws -> [ClubSearchHit] {
        try await get("/club/search?q=\(q.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "")")
    }
    func clubPick(slug: String?, title: String?, note: String?) async throws {
        var b: [String: Any] = [:]
        if let slug { b["slug"] = slug }
        if let title { b["title"] = title }
        if let note, !note.isEmpty { b["note"] = note }
        try await raw("POST", "/club/pick", body: b)
    }
    func clubRate(_ id: Int, rating: Double, review: String, cried: Bool) async throws {
        try await raw("POST", "/club/\(id)/rate", body: ["rating": rating, "review": review, "cried": cried])
    }
    func awards(_ year: String) async throws -> Awards { try await get("/club/awards?year=\(year)") }
}

// MARK: - Yemek ve adım ekranları

struct FoodStats: Codable {
    struct Per: Codable { var total: Int; var byKind: [String: Int]; var score: Double; var spent: Int; var topPlace: String? }
    var days: Int
    var per: [String: Per]
    var obur: String?
    var togetherMeals: Int
}

struct StepsStats: Codable {
    struct Today: Codable { var asya: Int; var yasin: Int; var leader: String?; var gap: Int }
    struct Day: Codable, Hashable { var day: String; var asya: Int; var yasin: Int }
    struct W: Codable { var label: String? }
    var today: Today
    var weight: [String: W]?
    var series: [Day]
}

extension API {
    func foodStats() async throws -> FoodStats { try await get("/food/stats?days=7") }
    func stepsStats() async throws -> StepsStats { try await get("/steps?days=7") }
}


// MARK: - Mısır'ın odası
struct RoomItem: Codable, Identifiable, Hashable { var key: String; var name: String; var price: Int; var owned: Bool; var id: String { key } }
struct RoomInfo: Codable { var pati: Int; var earned: Int; var earn: String; var items: [RoomItem] }

// MARK: - Eski filmlerden istatistik
struct HistoryFilm: Codable, Hashable, Identifiable {
    var slug: String; var name: String; var year: Int?; var poster_url: String?; var asya: Double?; var yasin: Double?; var watched_date: String?
    var id: String { slug + (watched_date ?? "") }
}
struct HistoryPerson: Codable { struct Dir: Codable { var name: String; var n: Int }; var films: Int; var avg: Double?; var liked: Int; var year: Int; var fives: Int; var director: Dir? }
struct ClubHistory: Codable {
    var commonCount: Int; var togetherCount: Int; var togetherMinutes: Int; var agreement: Int?; var sameRating: Int
    var bothLoved: [HistoryFilm]; var fights: [HistoryFilm]; var together: [HistoryFilm]
    var per: [String: HistoryPerson]; var generous: String?
}

// MARK: - Gardırop
struct CatProfile: Codable { var fur: String; var eyes: String; var outfit: String; var hat: String; var face: String; var neck: String; var pose: String? }
struct HomeStyle: Codable { var sofa: String; var bg: String }
struct CatDetail: Codable { var profile: CatProfile }
typealias CatOptions = [String: [String: String]]

extension API {
    func room() async throws -> RoomInfo { try await get("/room") }
    func buyRoomItem(_ key: String) async throws -> RoomInfo { try JSONDecoder().decode(RoomInfo.self, from: try await raw("POST", "/room/buy", body: ["key": key])) }
    func clubHistory() async throws -> ClubHistory { try await get("/club/history") }
    func catOptions() async throws -> CatOptions { try await get("/cats/options") }
    func cat(_ who: String) async throws -> CatDetail { try await get("/cats/\(who)") }
    func homeOptions() async throws -> CatOptions { try await get("/home/options") }
    func homeStyle() async throws -> HomeStyle { try await get("/home/style") }
    func setHomeStyle(_ patch: [String: String]) async throws { _ = try await raw("PUT", "/home/style", body: patch) }
    func setCatProfile(_ patch: [String: String]) async throws { _ = try await raw("PUT", "/cats/me/profile", body: patch) }
    func setPet(name: String?, fur: String?, eyes: String?) async throws {
        var b: [String: Any] = [:]
        if let name, !name.isEmpty { b["name"] = name }
        if let fur { b["fur"] = fur }
        if let eyes { b["eyes"] = eyes }
        _ = try await raw("PUT", "/pet", body: b)
    }
}

// MARK: - Anı kutusu ve harita
struct Memory: Codable, Identifiable, Hashable {
    var id: Int; var user: String?; var title: String?; var note: String?; var day: String?
    var district: String?; var lat: Double?; var lng: Double?; var url: String
}
struct PlaceSpot: Codable, Identifiable, Hashable {
    var id: Int; var created_by: String; var name: String; var lat: Double; var lng: Double
    var district: String?; var note: String?; var status: String
}
struct MapOverview: Codable {
    struct StampRow: Codable, Hashable { var district: String; var first_day: String; var note: String? }
    var stamps: [StampRow]; var memoryCount: [String: Int]; var memories: [Memory]; var places: [PlaceSpot]
}

extension API {
    func mapOverview() async throws -> MapOverview { try await get("/map/overview") }
    func memories(district: String? = nil) async throws -> [Memory] {
        guard let d = district else { return try await get("/memories") }
        return try await get("/memories?district=\(d.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? d)")
    }
    func addMemory(jpeg: Data, width: Int, height: Int, title: String?, note: String?, day: String?, district: String?, lat: Double?, lng: Double?) async throws -> Memory {
        var b: [String: Any] = ["image": jpeg.base64EncodedString(), "width": width, "height": height]
        if let title, !title.isEmpty { b["title"] = title }
        if let note, !note.isEmpty { b["note"] = note }
        if let day { b["day"] = day }
        if let district { b["district"] = district }
        if let lat, let lng { b["lat"] = lat; b["lng"] = lng }
        return try JSONDecoder().decode(Memory.self, from: try await raw("POST", "/memories", body: b))
    }
    func updateMemory(_ id: Int, _ patch: [String: Any]) async throws -> Memory {
        try JSONDecoder().decode(Memory.self, from: try await raw("PATCH", "/memories/\(id)", body: patch))
    }
    func deleteMemory(_ id: Int) async throws { try await raw("DELETE", "/memories/\(id)") }
    func addPlace(name: String, lat: Double, lng: Double, note: String?) async throws -> PlaceSpot {
        var b: [String: Any] = ["name": name, "lat": lat, "lng": lng]
        if let note, !note.isEmpty { b["note"] = note }
        return try JSONDecoder().decode(PlaceSpot.self, from: try await raw("POST", "/places", body: b))
    }
    func setPlaceStatus(_ id: Int, _ status: String) async throws { try await raw("PATCH", "/places/\(id)", body: ["status": status]) }
    func deletePlace(_ id: Int) async throws { try await raw("DELETE", "/places/\(id)") }
}

// MARK: - Yemek kayıtları ve anlık konum
struct FoodLog: Codable, Identifiable, Hashable {
    var id: Int; var user: String; var kind: String; var place: String?; var note: String?; var item: String?; var amount: Double?; var day: String; var created_at: String
    var kindTitle: String { FoodKind(rawValue: kind)?.title ?? kind }
    var together: Bool { note == "birlikte" }
    var time: String {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let d = f.date(from: created_at) ?? ISO8601DateFormatter().date(from: created_at)
        guard let d else { return "" }
        return d.formatted(.dateTime.hour().minute().locale(Locale(identifier: "tr_TR")))
    }
}
struct LocationNow: Codable { var me: LocationInfo.Who?; var partner: LocationInfo.Who?; var distance: LocationInfo.Distance? }

extension API {
    func foodLogs(days: Int = 7) async throws -> [FoodLog] { try await get("/food?days=\(days)") }
    func deleteFood(_ id: Int) async throws { try await raw("DELETE", "/food/\(id)") }
    func locationNow() async throws -> LocationNow { try await get("/location") }
}
