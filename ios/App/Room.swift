import SwiftUI
import WebKit

// MARK: - Mısır'ın odası (oyun alanı)

struct PetView: View {
    @EnvironmentObject var m: AppModel
    @State private var editing = false
    @State private var reload = 0

    var body: some View {
        let p = m.summary?.pet
        VStack(spacing: 10) {
            HStack {
                Text("\(p?.name ?? "Rıfkıcan")'ın odası").font(.pop(26, .heavy)).tracking(-0.6).lineLimit(1).minimumScaleFactor(0.7)
                Button { editing = true } label: {
                    Image(systemName: "pencil").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                        .frame(width: 32, height: 32).background(Color.kraft, in: Circle())
                }
                Spacer()
            }
            .padding(.horizontal, 16).padding(.top, 4)
            if let url = API.shared.imageURL("/pet/room.html") {
                PetRoomWeb(url: url, reload: reload) { msg in
                    switch msg["type"] as? String {
                    case "sound":
                        switch msg["name"] as? String { case "pop": Sound.pop(); case "chime": Sound.chime(); default: Sound.tap() }
                    case "changed":
                        Task { await m.refresh() }
                    default: break
                    }
                }
            }
        }
        .background(Color.paper.ignoresSafeArea())
        .sheet(isPresented: $editing, onDismiss: { reload += 1 }) { PetEditSheet(current: p).environmentObject(m) }
    }
}

/// Odanın kendisi sunucudaki sayfada: kedi dolaşır, eşyalarla oynar, konuşur; düzenleme ve dükkân da orada.
struct PetRoomWeb: UIViewRepresentable {
    var url: URL
    var reload: Int
    var onMessage: ([String: Any]) -> Void

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(context.coordinator, name: "yasya")
        cfg.allowsInlineMediaPlayback = true
        let w = WKWebView(frame: .zero, configuration: cfg)
        w.isOpaque = false; w.backgroundColor = .clear; w.scrollView.backgroundColor = .clear
        w.scrollView.contentInsetAdjustmentBehavior = .never
        w.load(URLRequest(url: url))
        context.coordinator.loaded = reload
        return w
    }
    func updateUIView(_ w: WKWebView, context: Context) {
        context.coordinator.onMessage = onMessage
        if context.coordinator.loaded != reload { context.coordinator.loaded = reload; w.load(URLRequest(url: url)) }
    }
    static func dismantleUIView(_ w: WKWebView, coordinator: Coord) {
        w.configuration.userContentController.removeScriptMessageHandler(forName: "yasya")
    }
    func makeCoordinator() -> Coord { Coord(onMessage: onMessage) }

    final class Coord: NSObject, WKScriptMessageHandler {
        var loaded = 0
        var onMessage: ([String: Any]) -> Void
        init(onMessage: @escaping ([String: Any]) -> Void) { self.onMessage = onMessage }
        func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let s = message.body as? String, let d = s.data(using: .utf8),
                  let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return }
            onMessage(o)
        }
    }
}

// MARK: - Gardırop

struct WardrobeView: View {
    @EnvironmentObject var m: AppModel
    @State private var options: CatOptions = [:]
    @State private var profile: CatProfile?
    @State private var tab = "hat"
    @State private var svg = ""
    @State private var saving = false
    @State private var sounds = Sound.enabled

    @State private var homeOpts: CatOptions = [:]
    @State private var home: HomeStyle?
    let tabs: [(String, String)] = [("fur", "Kürk"), ("eyes", "Göz"), ("outfit", "Kıyafet"), ("hat", "Şapka"), ("neck", "Aksesuar"), ("face", "Gözlük"), ("pose", "Poz"), ("sofa", "Koltuk"), ("bg", "Arka plan")]
    var isHome: Bool { tab == "sofa" || tab == "bg" }

    var body: some View {
        ScrollView {
            VStack(spacing: 14) {
                HStack {
                    Text("Gardırop").font(.pop(28, .heavy)).tracking(-0.8)
                    Spacer()
                    Text("\(m.name(m.me)) · \(options["fur"]?[profile?.fur ?? ""] ?? "")").font(.pop(12, .bold)).foregroundStyle(Color.burg)
                }
                if isHome {
                    // salonun önizlemesi (ikinizin ortak koltuğu ve arka planı)
                    ZStack {
                        HomeSceneView(sofa: home?.sofa, bg: home?.bg)
                        if saving { ProgressView().tint(.burg) }
                    }
                    .frame(height: 200).frame(maxWidth: .infinity)
                    .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                    Text("Salon ikinizin ortak alanı: biriniz değiştirince ikinizde de değişir.").font(.pop(11)).foregroundStyle(Color.mute)
                } else {
                ZStack {
                    Ellipse().fill(Color.sage)
                    SVGView(svg: svg).frame(width: 176, height: 182).padding(.top, 8)
                    if saving { ProgressView().tint(.burg) }
                }
                .frame(width: 190, height: 218)
                .overlay(Ellipse().strokeBorder(Color.brown, lineWidth: 10))
                .overlay(Ellipse().inset(by: 10).strokeBorder(Color(hex: 0xC9A27E), lineWidth: 3))
                }

                // askı rafı
                ScrollView(.horizontal) {
                VStack(spacing: 0) {
                    RoundedRectangle(cornerRadius: 3).fill(Color.brown).frame(height: 5)
                    HStack(alignment: .top, spacing: 6) {
                        ForEach(Array(tabs.enumerated()), id: \.offset) { i, t in
                            Button { tab = t.0; if isHome { Task { await preview() } } } label: {
                                VStack(spacing: 0) {
                                    Rectangle().fill(Color.brown).frame(width: 2, height: 12)
                                    Text(t.1).font(.pop(11, .bold)).foregroundStyle(tab == t.0 ? .white : Color.ink)
                                        .padding(.horizontal, 8).padding(.vertical, 6)
                                        .background(tab == t.0 ? Color.burg : Color.kraft, in: RoundedRectangle(cornerRadius: 8))
                                }
                                .rotationEffect(.degrees([-4, 3, -2, 4, -3, 2, -3, 3, -2][i % 9]), anchor: .top)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.horizontal, 4)
                }
                }
                .scrollIndicators(.hidden)

                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
                    ForEach(sortedOptions, id: \.0) { key, label in
                        let on = value(tab) == key
                        Button { choose(key) } label: {
                            VStack(spacing: 2) {
                                Image(systemName: icon).font(.system(size: 13, weight: .semibold))
                                Text(label).font(.pop(11, .semibold)).lineLimit(2).multilineTextAlignment(.center).minimumScaleFactor(0.8)
                            }
                            .foregroundStyle(on ? .white : Color.ink)
                            .frame(maxWidth: .infinity).frame(height: 54)
                            .background(on ? Color.leaf : .white, in: RoundedRectangle(cornerRadius: 12))
                            .overlay(RoundedRectangle(cornerRadius: 12).stroke(on ? .clear : Color(hex: 0xE3DCCD), lineWidth: 1.5))
                        }
                        .buttonStyle(.plain)
                    }
                }
                Text("Seçtiğin her şey widget'lara ve \(m.name(m.partner))'nın ekranına da yansır.").font(.pop(11)).foregroundStyle(Color.mute)
                Toggle(isOn: Binding(get: { sounds }, set: { sounds = $0; Sound.enabled = $0; if $0 { Sound.chime() } })) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text("Uygulama sesleri").font(.pop(14, .bold))
                        Text("Dokunma tıkı ve dürtme sesi").font(.pop(11)).foregroundStyle(Color.mute)
                    }
                }
                .tint(.leaf).padding(14).background(.white, in: RoundedRectangle(cornerRadius: 16))
            }
            .padding(.horizontal, 16).padding(.bottom, 30)
        }
        .scrollIndicators(.hidden)
        .background(Color.paper.ignoresSafeArea())
        .task { await load() }
    }

    var icon: String {
        switch tab { case "fur": "paintpalette"; case "eyes": "eye"; case "outfit": "tshirt"; case "hat": "crown"; case "face": "eyeglasses"; case "pose": "figure.wave"; case "sofa": "sofa"; case "bg": "photo"; default: "sparkles" }
    }
    var sortedOptions: [(String, String)] {
        let o = (isHome ? homeOpts[tab] : options[tab]) ?? [:]
        let first = ["yok", "otur", "kadife", "salon"]
        return o.sorted { (first.contains($0.key) ? 0 : 1, $0.value) < (first.contains($1.key) ? 0 : 1, $1.value) }.map { ($0.key, $0.value) }
    }
    func value(_ k: String) -> String? {
        if k == "sofa" { return home?.sofa }
        if k == "bg" { return home?.bg }
        guard let p = profile else { return nil }
        switch k { case "fur": return p.fur; case "eyes": return p.eyes; case "outfit": return p.outfit; case "hat": return p.hat; case "face": return p.face; case "pose": return p.pose ?? "otur"; default: return p.neck }
    }
    func choose(_ key: String) {
        Sound.tap()
        if isHome {
            guard var h = home else { return }
            if tab == "sofa" { h.sofa = key } else { h.bg = key }
            home = h
            let t = tab
            Task {
                saving = true; defer { saving = false }
                do { try await API.shared.setHomeStyle([t: key]); m.notice = "Salon güncellendi"; await m.refresh() }
                catch { m.error = error.localizedDescription }
            }
            return
        }
        guard var p = profile else { return }
        switch tab { case "fur": p.fur = key; case "eyes": p.eyes = key; case "outfit": p.outfit = key; case "hat": p.hat = key; case "face": p.face = key; case "pose": p.pose = key; default: p.neck = key }
        profile = p
        let t = tab
        Task {
            saving = true; defer { saving = false }
            do { try await API.shared.setCatProfile([t: key]); await preview(); await m.refresh() }
            catch { m.error = error.localizedDescription }
        }
    }
    func preview() async { svg = (try? await API.shared.svg("/cats/\(m.me)/film.svg?scene=normal&anim=1")) ?? svg }
    func load() async {
        options = (try? await API.shared.catOptions()) ?? [:]
        homeOpts = (try? await API.shared.homeOptions()) ?? [:]
        home = try? await API.shared.homeStyle()
        profile = (try? await API.shared.cat(m.me))?.profile
        await preview()
    }
}

/// Sunucunun SVG kedisini olduğu gibi gösterir
struct SVGView: UIViewRepresentable {
    var svg: String
    func makeUIView(context: Context) -> WKWebView {
        let w = WKWebView(); w.isOpaque = false; w.backgroundColor = .clear; w.scrollView.backgroundColor = .clear
        w.scrollView.isScrollEnabled = false; w.isUserInteractionEnabled = false
        return w
    }
    func updateUIView(_ w: WKWebView, context: Context) {
        guard context.coordinator.last != svg else { return }
        context.coordinator.last = svg
        w.loadHTMLString("""
        <html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:transparent;height:100%}svg{width:100%;height:100%;display:block}</style></head><body>\(svg)</body></html>
        """, baseURL: nil)
    }
    func makeCoordinator() -> C { C() }
    final class C { var last = "" }
}


// MARK: - Mısır'ı düzenle (isim, kürk, göz)

struct PetEditSheet: View {
    @EnvironmentObject var m: AppModel
    let current: PetInfo?
    @Environment(\.dismiss) var dismiss
    @State private var name = ""
    @State private var fur: String?
    @State private var eyes: String?
    @State private var options: CatOptions = [:]
    @State private var preview = ""
    @State private var busy = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text("Yavrumuzu düzenle").font(.pop(24, .heavy)).padding(.top, 8)
                    ZStack {
                        Circle().fill(Color.sage)
                        SVGView(svg: preview).frame(width: 150, height: 156).padding(.top, 6)
                    }
                    .frame(width: 170, height: 170).frame(maxWidth: .infinity)
                    TextField("İsim", text: $name).font(.pop(18, .bold)).padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
                    Text("Kürk").font(.pop(14, .heavy))
                    chips(options["fur"] ?? [:], selected: fur) { fur = $0 }
                    Text("Gözler").font(.pop(14, .heavy))
                    chips(options["eyes"] ?? [:], selected: eyes) { eyes = $0 }
                    Text("İkinizin ortak yavrusu: değiştirdiğinde \(m.name(m.partner))'da da değişir.").font(.pop(11)).foregroundStyle(Color.mute)
                    Button { save() } label: {
                        Group { if busy { ProgressView().tint(.white) } else { Text("Kaydet").font(.pop(15, .bold)) } }
                            .frame(maxWidth: .infinity).frame(height: 50).background(Color.burg, in: Capsule()).foregroundStyle(.white)
                    }
                    .disabled(busy || name.trimmingCharacters(in: .whitespaces).isEmpty)
                }
                .padding(20)
            }
            .background(Color.paper)
        }
        .task {
            name = current?.name ?? "Rıfkıcan"
            options = (try? await API.shared.catOptions()) ?? [:]
            preview = (try? await API.shared.svg("/pet.svg")) ?? ""
        }
    }

    func chips(_ o: [String: String], selected: String?, pick: @escaping (String) -> Void) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
            ForEach(o.sorted { $0.value < $1.value }, id: \.key) { k, v in
                Button { pick(k) } label: {
                    Text(v).font(.pop(12, .semibold)).lineLimit(1).minimumScaleFactor(0.8)
                        .foregroundStyle(selected == k ? .white : Color.ink)
                        .frame(maxWidth: .infinity).frame(height: 38)
                        .background(selected == k ? Color.leaf : .white, in: RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain)
            }
        }
    }

    func save() {
        busy = true
        Task {
            defer { busy = false }
            do {
                try await API.shared.setPet(name: name.trimmingCharacters(in: .whitespaces), fur: fur, eyes: eyes)
                await m.refresh()
                dismiss()
            } catch { m.error = error.localizedDescription }
        }
    }
}
