import Foundation

enum Config {
    /// Ekran görüntüsü için demo modu: simülatörde -demoServer argümanıyla açılır (gerçek telefonda hiç olmaz)
    static let demo = UserDefaults.standard.string(forKey: "demoServer") != nil
    static let appGroup = "group.com.yasin.yasya"
    static let bgRefreshId = "com.yasin.yasya.refresh"
    /// İlk randevu ve sevgili olma günü
    static let together = DateComponents(calendar: .init(identifier: .gregorian), timeZone: TimeZone(identifier: "Europe/Istanbul"), year: 2026, month: 10, day: 21).date!
    static let met = DateComponents(calendar: .init(identifier: .gregorian), timeZone: TimeZone(identifier: "Europe/Istanbul"), year: 2026, month: 8, day: 1).date!

    static var istanbul: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Europe/Istanbul")!
        c.locale = Locale(identifier: "tr_TR")
        return c
    }
    /// Kaç gündür sevgiliyiz (13 Aralık 2026 → 53)
    static func daysTogether(_ now: Date = .now) -> Int {
        (istanbul.dateComponents([.day], from: istanbul.startOfDay(for: together), to: istanbul.startOfDay(for: now)).day ?? 0)
    }
}
