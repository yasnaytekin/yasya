import Foundation
#if canImport(WidgetKit)
import WidgetKit
#endif

/// Uygulama ve widget'ın ortak kullandığı depo (App Group).
enum Store {
    static let defaults = UserDefaults(suiteName: Config.appGroup) ?? .standard
    static var container: URL {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Config.appGroup)
            ?? FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    }

    static var serverURL: String? {
        get { defaults.string(forKey: "server") }
        set { defaults.set(newValue, forKey: "server") }
    }
    static var token: String? {
        get { defaults.string(forKey: "token") }
        set { defaults.set(newValue, forKey: "token") }
    }
    static var me: String? {
        get { defaults.string(forKey: "me") }
        set { defaults.set(newValue, forKey: "me") }
    }
    static var isPaired: Bool { serverURL != nil && token != nil && me != nil }

    // son özet: widget ağ olmadan da bir şey gösterebilsin
    static var lastSummary: Summary? {
        get { defaults.data(forKey: "summary").flatMap { try? JSONDecoder().decode(Summary.self, from: $0) } }
        set { defaults.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "summary") }
    }

    /// Kedi resimleri (uygulama SVG'den PNG'ye çevirip buraya yazar, widget okur)
    static func imageURL(_ key: String) -> URL { container.appendingPathComponent("img-\(key).png") }
    static func image(_ key: String) -> Data? { try? Data(contentsOf: imageURL(key)) }

    /// Uzak resimleri (afişler) App Group'ta önbelleğe al; widget her seferinde yeniden indirmesin
    static func cachedImageData(_ urlString: String?, timeout: Double = 15) async -> Data? {
        guard let s = urlString, let url = URL(string: s) else { return nil }
        let name = "c-" + String(s.utf8.reduce(UInt64(5381)) { ($0 &* 33) &+ UInt64($1) }, radix: 36) + ".img"
        let file = container.appendingPathComponent(name)
        if let d = try? Data(contentsOf: file) { return d }
        var req = URLRequest(url: url); req.timeoutInterval = timeout
        guard let res = try? await URLSession.shared.data(for: req) else { return nil }
        let d = res.0
        try? d.write(to: file, options: .atomic)
        return d
    }

    static func reset() { ["server", "token", "me", "summary"].forEach { defaults.removeObject(forKey: $0) } }
}

struct APIError: LocalizedError {
    var status: Int; var message: String
    var errorDescription: String? { message }
}

/// Yasya sunucusu istemcisi (Bearer token).
struct API {
    static let shared = API()
    private let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 15
        c.waitsForConnectivity = false
        return URLSession(configuration: c)
    }()

    func url(_ path: String) throws -> URL {
        guard var base = Store.serverURL else { throw APIError(status: 0, message: "Sunucu adresi yok") }
        while base.hasSuffix("/") { base.removeLast() }
        guard let u = URL(string: base + path) else { throw APIError(status: 0, message: "Adres geçersiz") }
        return u
    }

    @discardableResult
    func raw(_ method: String, _ path: String, body: [String: Any]? = nil, auth: Bool = true) async throws -> Data {
        var r = URLRequest(url: try url(path))
        r.httpMethod = method
        if auth, let t = Store.token { r.setValue("Bearer \(t)", forHTTPHeaderField: "Authorization") }
        if let body {
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let result: (Data, URLResponse)
        do { result = try await session.data(for: r) }
        catch let e as URLError where e.code == .cancelled { throw CancellationError() }   // iptal hata değil
        catch let e as URLError { throw APIError(status: 0, message: "Bağlantı sorunu (\(path)): \(e.localizedDescription)") }
        let (data, resp) = result
        let status = (resp as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            let msg = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? String
            throw APIError(status: status, message: msg ?? "Sunucu hatası (\(status))")
        }
        return data
    }

    func get<T: Decodable>(_ path: String) async throws -> T {
        try JSONDecoder().decode(T.self, from: try await raw("GET", path))
    }

    // ---- uç noktalar
    func pair(server: String, code: String) async throws -> PairResult {
        Store.serverURL = server
        let d = try await raw("POST", "/auth/pair", body: ["code": code], auth: false)
        return try JSONDecoder().decode(PairResult.self, from: d)
    }

    func summary() async throws -> Summary {
        let s: Summary = try await get("/widgets/summary")
        Store.lastSummary = s
        return s
    }

    func water(_ delta: Int) async throws { try await raw("POST", "/water", body: ["delta": delta]) }
    func waterNudge() async throws { try await raw("POST", "/water/nudge") }
    func battery(level: Int, charging: Bool) async throws { try await raw("POST", "/battery", body: ["level": level, "charging": charging]) }
    func feedPet(_ action: String = "feed") async throws { try await raw("POST", "/pet/\(action)") }
    func logFood(_ kind: FoodKind, place: String? = nil, together: Bool = false, item: String? = nil, amount: Double? = nil) async throws {
        var b: [String: Any] = ["kind": kind.rawValue]
        if let place, !place.isEmpty { b["place"] = place }
        if let item, !item.isEmpty { b["item"] = item }
        if let amount, amount > 0 { b["amount"] = amount }
        if together { b["together"] = true }
        try await raw("POST", "/food", body: b)
    }
    func poke(_ kind: PokeKind) async throws { try await raw("POST", "/poke", body: ["kind": kind.rawValue]) }
    func steps(_ n: Int, day: String? = nil) async throws {
        var b: [String: Any] = ["steps": n, "source": "healthkit"]
        if let day { b["day"] = day }
        try await raw("POST", "/steps", body: b)
    }
    func location(lat: Double, lng: Double, accuracy: Double) async throws {
        try await raw("POST", "/location", body: ["lat": lat, "lng": lng, "accuracy": accuracy])
    }
    func registerDevice(token: String, sandbox: Bool) async throws {
        try await raw("POST", "/devices", body: ["token": token, "kind": "apns", "env": sandbox ? "sandbox" : "production"])
    }
    func exams() async throws -> [Exam] { try await get("/exams?all=1") }
    func addExam(title: String, at: Date) async throws {
        try await raw("POST", "/exams", body: ["title": title, "at": ISO8601DateFormatter().string(from: at)])
    }
    func deleteExam(_ id: Int) async throws { try await raw("DELETE", "/exams/\(id)") }
    @discardableResult
    func status(_ kind: StatusKind, text: String? = nil, lat: Double? = nil, lng: Double? = nil) async throws -> StatusPair {
        var b: [String: Any] = ["kind": kind.rawValue]
        if let text, !text.isEmpty { b["text"] = text }
        if let lat, let lng { b["lat"] = lat; b["lng"] = lng }
        let d = try await raw("POST", "/status", body: b)
        _ = try? await summary()
        return try JSONDecoder().decode(StatusPair.self, from: d)
    }
    func activity() async { _ = try? await raw("POST", "/activity") }
    func svg(_ path: String) async throws -> String { String(decoding: try await raw("GET", path), as: UTF8.self) }
}

enum Widgets {
    static func reload() {
        #if canImport(WidgetKit)
        WidgetCenter.shared.reloadAllTimelines()
        #endif
    }
}
