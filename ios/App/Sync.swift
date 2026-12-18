import Foundation
import HealthKit
import CoreLocation
import UIKit

/// HealthKit'ten bugünkü (ve dünkü) adımı sunucuya gönderir.
final class HealthSync: @unchecked Sendable {
    static let shared = HealthSync()
    private let store = HKHealthStore()
    private let type = HKQuantityType(.stepCount)

    func authorize() async {
        guard HKHealthStore.isHealthDataAvailable(), !Config.demo else { return }
        try? await store.requestAuthorization(toShare: [], read: [type])
        try? await store.enableBackgroundDelivery(for: type, frequency: .hourly)
        let q = HKObserverQuery(sampleType: type, predicate: nil) { _, done, _ in
            Task { await self.sync(); done() }
        }
        store.execute(q)
    }

    func sync() async {
        guard Store.isPaired, HKHealthStore.isHealthDataAvailable() else { return }
        let cal = Config.istanbul
        let today = cal.startOfDay(for: .now)
        for offset in [-1, 0] {
            guard let start = cal.date(byAdding: .day, value: offset, to: today),
                  let end = cal.date(byAdding: .day, value: 1, to: start) else { continue }
            let n = await steps(from: start, to: min(end, .now))
            let f = DateFormatter(); f.calendar = cal; f.timeZone = cal.timeZone; f.dateFormat = "yyyy-MM-dd"
            if n > 0 { try? await API.shared.steps(n, day: f.string(from: start)) }
        }
    }

    private func steps(from: Date, to: Date) async -> Int {
        await withCheckedContinuation { c in
            let pred = HKQuery.predicateForSamples(withStart: from, end: to, options: .strictStartDate)
            let q = HKStatisticsQuery(quantityType: type, quantitySamplePredicate: pred, options: .cumulativeSum) { _, r, _ in
                c.resume(returning: Int(r?.sumQuantity()?.doubleValue(for: .count()) ?? 0))
            }
            store.execute(q)
        }
    }
}

/// Önemli konum değişikliklerinde (yaklaşık 500 m) sunucuya konum yollar; pili yormaz.
final class LocationSync: NSObject, CLLocationManagerDelegate {
    static let shared = LocationSync()
    private let manager = CLLocationManager()
    private var lastSent: Date = .distantPast

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
        manager.pausesLocationUpdatesAutomatically = true
    }

    /// Son 15 dakikadaki konum (haber verirken semti eklemek için)
    var recent: CLLocation? {
        guard let l = manager.location, Date().timeIntervalSince(l.timestamp) < 15 * 60 else { return nil }
        return l
    }

    /// Kullanıcı haritada "konumumu paylaş" deyince
    func start() {
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse: manager.requestAlwaysAuthorization(); manager.requestLocation()
        default: resume()
        }
    }

    func resume() {
        guard Store.isPaired, !Config.demo else { return }
        switch manager.authorizationStatus {
        case .authorizedAlways:
            manager.startMonitoringSignificantLocationChanges()
            manager.requestLocation()
        case .authorizedWhenInUse:
            manager.requestLocation()
        default: break
        }
    }

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        if m.authorizationStatus == .authorizedWhenInUse { m.requestAlwaysAuthorization() }
        resume()
        if live, authorized { m.startUpdatingLocation() }
    }

    /// Harita ekranı açıkken sürekli konum al (20 sn'de bir sunucuya)
    private(set) var live = false
    var onUpdate: ((CLLocation) -> Void)?
    func startLive() {
        live = true
        switch manager.authorizationStatus {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedAlways, .authorizedWhenInUse:
            manager.desiredAccuracy = kCLLocationAccuracyHundredMeters   // GPS'i sonuna kadar zorlamasın
            manager.distanceFilter = 50
            manager.startUpdatingLocation()
        default: break
        }
    }
    func stopLive() { live = false; manager.stopUpdatingLocation() }
    var authorized: Bool { [.authorizedAlways, .authorizedWhenInUse].contains(manager.authorizationStatus) }
    var denied: Bool { [.denied, .restricted].contains(manager.authorizationStatus) }

    func locationManager(_ m: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        if let l = locations.last { onUpdate?(l) }
        guard let l = locations.last, Date().timeIntervalSince(lastSent) > (live ? 20 : 60) else { return }
        lastSent = .now
        Task {
            try? await API.shared.location(lat: l.coordinate.latitude, lng: l.coordinate.longitude, accuracy: l.horizontalAccuracy)
            await BatterySync.push()   // konum geldikçe pil de gitsin (arka planda da çalışır)
        }
    }

    func locationManager(_ m: CLLocationManager, didFailWithError error: Error) {}
}


/// Pil durumunu sunucuya bildirir (en fazla 5 dakikada bir)
@MainActor
enum BatterySync {
    static var last = Date.distantPast
    static func push(force: Bool = false) async {
        guard Store.token != nil, force || Date().timeIntervalSince(last) > 300 else { return }
        UIDevice.current.isBatteryMonitoringEnabled = true
        let lv = UIDevice.current.batteryLevel
        guard lv >= 0 else { return }
        let st = UIDevice.current.batteryState
        last = .now
        try? await API.shared.battery(level: Int((lv * 100).rounded()), charging: st == .charging || st == .full)
    }
}
