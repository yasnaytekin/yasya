import AppIntents
import WidgetKit

// Widget'taki butonlar: uygulamayı açmadan sunucuya yazar, sonra widget'ı yeniler (iOS 17+)

struct FeedPetIntent: AppIntent {
    static var title: LocalizedStringResource = "Mısır'a mama ver"
    func perform() async throws -> some IntentResult {
        try await API.shared.feedPet("feed")
        _ = try? await API.shared.summary()
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

struct LogFoodIntent: AppIntent {
    static var title: LocalizedStringResource = "Yemek kaydet"
    @Parameter(title: "Tür") var kind: String
    init() { kind = FoodKind.ev.rawValue }
    init(kind: FoodKind) { self.kind = kind.rawValue }
    func perform() async throws -> some IntentResult {
        try await API.shared.logFood(FoodKind(rawValue: kind) ?? .ev)
        _ = try? await API.shared.summary()
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

struct PokeIntent: AppIntent {
    static var title: LocalizedStringResource = "Dürt"
    @Parameter(title: "Tür") var kind: String
    init() { kind = PokeKind.durt.rawValue }
    init(kind: PokeKind) { self.kind = kind.rawValue }
    func perform() async throws -> some IntentResult {
        try await API.shared.poke(PokeKind(rawValue: kind) ?? .durt)
        return .result()
    }
}

struct StatusIntent: AppIntent {
    static var title: LocalizedStringResource = "Haber ver"
    @Parameter(title: "Durum") var kind: String
    init() { kind = StatusKind.uyandim.rawValue }
    init(kind: StatusKind) { self.kind = kind.rawValue }
    func perform() async throws -> some IntentResult {
        // widget'tan konum alamıyoruz; sunucu son bilinen semti kullanır
        try await API.shared.status(StatusKind(rawValue: kind) ?? .uyandim)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

struct PetActionIntent: AppIntent {
    static var title: LocalizedStringResource = "Mısır'la ilgilen"
    @Parameter(title: "Eylem") var action: String
    init() { action = "feed" }
    init(action: String) { self.action = action }
    func perform() async throws -> some IntentResult {
        try await API.shared.feedPet(action)
        _ = try? await API.shared.summary()
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

/// "Başka öner" gibi düğmeler: sadece yeni veri çekip widget'ı yeniler
struct RefreshIntent: AppIntent {
    static var title: LocalizedStringResource = "Yenile"
    func perform() async throws -> some IntentResult {
        _ = try? await API.shared.summary()
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
