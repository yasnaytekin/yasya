import SwiftUI
import AudioToolbox

// MARK: - Sesler

enum Sound {
    private static var ids: [String: SystemSoundID] = [:]
    static var enabled: Bool {
        get { UserDefaults.standard.object(forKey: "sesler") as? Bool ?? true }
        set { UserDefaults.standard.set(newValue, forKey: "sesler") }
    }
    private static func play(_ name: String) {
        guard enabled else { return }
        if ids[name] == nil, let url = Bundle.main.url(forResource: name, withExtension: "wav") {
            var id: SystemSoundID = 0
            AudioServicesCreateSystemSoundID(url as CFURL, &id)
            ids[name] = id
        }
        if let id = ids[name] { AudioServicesPlaySystemSound(id) }
    }
    static func tap() { play("tik") }
    static func pop() { play("pop") }
    static func chime() { play("yasya") }
}

// MARK: - Etkinlik kaydı (ekran süreleri, oturumlar, dokunuşlar)

@MainActor
final class Tracker {
    static let shared = Tracker()
    private var queue: [[String: Any]] = []
    private var sessionStart: Date?
    private let key = "bekleyenEtkinlikler"

    init() {
        if let saved = UserDefaults.standard.array(forKey: key) as? [[String: Any]] { queue = saved }
    }

    func screen(_ name: String, ms: Int) { if ms > 500 { add(["kind": "screen", "name": name, "ms": ms]) } }
    func tap(_ name: String) { add(["kind": "tap", "name": name]) }
    func widgetOpened(_ host: String) { add(["kind": "widget", "name": host]) }

    func sessionBegan() {
        guard sessionStart == nil else { return }
        sessionStart = .now
        add(["kind": "open"])
    }
    func sessionEnded() {
        if let s = sessionStart { add(["kind": "session", "ms": Int(Date().timeIntervalSince(s) * 1000)]) }
        sessionStart = nil
        flush()
    }

    private func add(_ e: [String: Any]) {
        var e = e
        e["at"] = ISO8601DateFormatter().string(from: .now)
        queue.append(e)
        if queue.count > 500 { queue.removeFirst(queue.count - 500) }
        save()
        if queue.count >= 20 { flush() }
    }
    private func save() { UserDefaults.standard.set(queue, forKey: key) }

    func flush() {
        guard !queue.isEmpty, Store.isPaired else { return }
        let batch = queue
        queue = []; save()
        Task {
            do { try await API.shared.raw("POST", "/activity", body: ["platform": "ios", "events": batch]) }
            catch { queue.insert(contentsOf: batch, at: 0); save() }
        }
    }
}

private struct TrackScreen: ViewModifier {
    let name: String
    @State private var start: Date?
    func body(content: Content) -> some View {
        content
            .onAppear { start = .now }
            .onDisappear { if let s = start { Tracker.shared.screen(name, ms: Int(Date().timeIntervalSince(s) * 1000)); start = nil } }
    }
}

extension View {
    /// Bu ekranda ne kadar kalındığını kaydeder
    func track(_ name: String) -> some View { modifier(TrackScreen(name: name)) }
}
