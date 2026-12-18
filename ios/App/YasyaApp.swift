import SwiftUI
import UIKit
import UserNotifications
import BackgroundTasks

@main
struct YasyaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var model = AppModel()
    @Environment(\.scenePhase) private var phase

    init() {
        // Demo modu (yalnız simülatördeki ekran görüntüsü işi): test sunucusuna bağlan
        let d = UserDefaults.standard
        if let s = d.string(forKey: "demoServer") {
            Store.serverURL = s; Store.token = d.string(forKey: "demoToken"); Store.me = d.string(forKey: "demoMe")
        }
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .preferredColorScheme(.light)
                .tint(.burg)
        }
        .onChange(of: phase) { _, p in
            if p == .active { Tracker.shared.sessionBegan(); Task { await model.wake() } }
            if p == .background { Tracker.shared.sessionEnded(); AppDelegate.scheduleRefresh() }
        }
    }
}

/// Uygulamanın tek durumu: son özet + yardımcı işler
@MainActor
final class AppModel: ObservableObject {
    @Published var paired = Store.isPaired
    @Published var summary: Summary? = Store.lastSummary
    /// Gösterilecek hata. İptal edilen istekler (ekran değişince ya da uygulama arka plana geçince) hata sayılmaz.
    @Published var error: String? {
        didSet {
            guard let e = error?.lowercased() else { return }
            if e == "cancelled" || e.contains("iptal edildi") || e.contains("cancellationerror") || e.contains("cancelled") { error = nil }
        }
    }
    /// Kısa "gönderildi" şeridi
    @Published var notice: String?
    @Published var busy = false
    /// kedi resimleri yeniden çizilince artar; resimli görünümler kendini yeniler
    @Published var imageVersion = 0

    var me: String { Store.me ?? summary?.me ?? "yasin" }
    var partner: String { me == "asya" ? "yasin" : "asya" }
    func name(_ u: String) -> String { u == "asya" ? "Asya" : "Yasin" }
    func dative(_ u: String) -> String { u == "asya" ? "Asya'ya" : "Yasin'e" }

    func wake() async {
        guard paired else { return }
        Tracker.shared.flush()
        await HealthSync.shared.sync()
        LocationSync.shared.resume()
        await refresh()
    }

    func refresh() async {
        guard paired else { return }
        await BatterySync.push()
        do {
            summary = try await API.shared.summary()
            error = nil
            await CatRenderer.shared.renderAll()
            imageVersion += 1
            // widget'lar ağa çıkmadan bulsun diye afişleri önbelleğe al
            if let f = summary?.films {
                let urls = [f.today?.poster_url, f.tonight?.poster_url, f.lastNight?.poster_url] + (f.crossover ?? []).prefix(4).map(\.poster_url)
                await withTaskGroup(of: Void.self) { g in for u in urls.compactMap({ $0 }) { g.addTask { _ = await Store.cachedImageData(u) } } }
            }
            Widgets.reload()
        } catch is CancellationError {
        } catch { self.error = error.localizedDescription }
    }

    /// Bir eylemi yap, sonra her şeyi tazele
    func run(done: String? = nil, sound: Bool = true, _ work: @escaping () async throws -> Void) {
        if sound { Sound.tap() }
        Task {
            busy = true; defer { busy = false }
            do {
                try await work()
                UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                if let done { show(done) }
            }
            catch { self.error = error.localizedDescription }
            await refresh()
        }
    }
    func show(_ text: String) {
        withAnimation(.spring(response: 0.3)) { notice = text }
        let t = text
        Task { try? await Task.sleep(nanoseconds: 1_800_000_000); if notice == t { withAnimation { notice = nil } } }
    }

    /// Haber ver: varsa taze konumu da ekler (sunucu semti bulup bildirime yazar)
    func sendStatus(_ k: StatusKind, text: String? = nil) {
        let loc = LocationSync.shared.recent
        run(done: "\(dative(partner)) haber verildi") { try await API.shared.status(k, text: text, lat: loc?.coordinate.latitude, lng: loc?.coordinate.longitude) }
    }

    func pair(server: String, code: String) async {
        do {
            let r = try await API.shared.pair(server: server.trimmingCharacters(in: .whitespaces), code: code)
            Store.token = r.token; Store.me = r.user
            paired = true
            AppDelegate.askForNotifications()
            await HealthSync.shared.authorize()
            await wake()
        } catch {
            Store.reset()
            self.error = error.localizedDescription
        }
    }

    func unpair() { Store.reset(); paired = false; summary = nil; Widgets.reload() }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        BGTaskScheduler.shared.register(forTaskWithIdentifier: Config.bgRefreshId, using: nil) { task in
            Self.handleRefresh(task as! BGAppRefreshTask)
        }
        if Store.isPaired { application.registerForRemoteNotifications() }
        LocationSync.shared.resume()
        return true
    }

    static func askForNotifications() {
        if Config.demo { return }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in
            DispatchQueue.main.async { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        let hex = deviceToken.map { String(format: "%02x", $0) }.joined()
        #if DEBUG
        let sandbox = true
        #else
        let sandbox = false   // TestFlight ve App Store üretim APNs kullanır
        #endif
        Task { try? await API.shared.registerDevice(token: hex, sandbox: sandbox) }
    }

    /// Sunucudan gelen sessiz itme: veriyi çek, kedileri çiz, widget'ları yenile
    nonisolated func application(_ application: UIApplication, didReceiveRemoteNotification userInfo: [AnyHashable: Any]) async -> UIBackgroundFetchResult {
        guard Store.isPaired else { return .noData }
        _ = try? await API.shared.summary()
        await CatRenderer.shared.renderAll()
        Widgets.reload()
        return .newData
    }

    // uygulama açıkken de bildirim görünsün
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        Widgets.reload()
        return [.banner, .sound]
    }

    static func scheduleRefresh() {
        let r = BGAppRefreshTaskRequest(identifier: Config.bgRefreshId)
        r.earliestBeginDate = .now.addingTimeInterval(30 * 60)
        try? BGTaskScheduler.shared.submit(r)
    }

    static func handleRefresh(_ task: BGAppRefreshTask) {
        scheduleRefresh()
        let job = Task {
            await HealthSync.shared.sync()
            _ = try? await API.shared.summary()
            await CatRenderer.shared.renderAll()
            Widgets.reload()
            task.setTaskCompleted(success: true)
        }
        task.expirationHandler = { job.cancel() }
    }
}
