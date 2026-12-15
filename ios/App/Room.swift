import SwiftUI
import WebKit

// MARK: - Mısır'ın odası (oyun alanı)

struct PetView: View {
    @EnvironmentObject var m: AppModel
    @State private var room: RoomInfo?
    @State private var bounce = false
    @State private var toast: String?
    @State private var editing = false

    /// Satın alınan eşyaların odadaki yerleri (358×400 çizim koordinatında)
    static let spots: [String: CGRect] = [
        "saksi": CGRect(x: 118, y: 236, width: 46, height: 42),
        "akvaryum": CGRect(x: 4, y: 226, width: 76, height: 68),
        "hamak": CGRect(x: 170, y: 150, width: 66, height: 60),
        "projeksiyon": CGRect(x: 206, y: 292, width: 64, height: 58),
    ]

    var body: some View {
        let p = m.summary?.pet
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text("\(p?.name ?? "Rıfkıcan")'ın odası").font(.pop(26, .heavy)).tracking(-0.6).lineLimit(1).minimumScaleFactor(0.7)
                    Button { editing = true } label: {
                        Image(systemName: "pencil").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.ink)
                            .frame(width: 32, height: 32).background(Color.kraft, in: Circle())
                    }
                    Spacer()
                    HStack(spacing: 4) {
                        Image(systemName: "pawprint.fill").font(.system(size: 12))
                        Text("\(room?.pati ?? 0)").font(.pop(13, .heavy))
                    }
                    .foregroundStyle(Color.brown).padding(.horizontal, 12).frame(height: 32).background(Color.kraft, in: Capsule())
                }
                .padding(.top, 4)

                scene(p)

                HStack(spacing: 10) {
                    bar("Tokluk", p?.fullness ?? 0, Color(hex: 0x9A6B43))
                    bar("Mutluluk", p?.happiness ?? 0, .burg)
                    bar("Enerji", p?.energy ?? 0, .leaf)
                }
                Text(p?.mood ?? "").font(.pop(13, .bold)).foregroundStyle(Color.burg)

                HStack(alignment: .firstTextBaseline) {
                    Text("Odayı süsle").font(.pop(16, .heavy))
                    Spacer()
                    Text("ikinizin patisi ortak").font(.pop(11)).foregroundStyle(Color.mute)
                }
                .padding(.top, 6)
                ScrollView(.horizontal) {
                    HStack(spacing: 8) { ForEach(room?.items ?? []) { shopCard($0) } }.padding(.vertical, 2)
                }
                .scrollIndicators(.hidden)
                Text("Pati kazan: \(room?.earn ?? "")").font(.pop(11)).foregroundStyle(Color.mute)
            }
            .padding(.horizontal, 16).padding(.bottom, 30)
        }
        .scrollIndicators(.hidden)
        .background(Color.paper.ignoresSafeArea())
        .overlay(alignment: .top) {
            if let toast {
                Text(toast).font(.pop(13, .bold)).foregroundStyle(.white).padding(.horizontal, 16).frame(height: 38)
                    .background(Color.ink, in: Capsule()).transition(.move(edge: .top).combined(with: .opacity)).padding(.top, 6)
            }
        }
        .task { await load() }
        .refreshable { await m.refresh(); await load() }
        .sheet(isPresented: $editing) { PetEditSheet(current: p).environmentObject(m) }
    }

    func scene(_ p: PetInfo?) -> some View {
        GeometryReader { g in
            let s = g.size.width / 358
            ZStack(alignment: .topLeading) {
                Image("room").resizable().frame(width: 358 * s, height: 400 * s)
                // duvardaki çerçevede ilk randevu fotoğrafı
                AsyncImage(url: API.shared.imageURL("/cover.jpg")) { $0.resizable().scaledToFill() } placeholder: { Color(hex: 0xFBF7EE) }
                    .frame(width: 58 * s, height: 64 * s).clipped().offset(x: 192 * s, y: 46 * s)
                ForEach(room?.items.filter { $0.owned && Self.spots[$0.key] != nil } ?? []) { it in
                    let r = Self.spots[it.key]!
                    Image("item_\(it.key)").resizable().scaledToFit()
                        .frame(width: r.width * s, height: r.height * s).offset(x: r.minX * s, y: r.minY * s)
                }
                CatImage(key: "pet", height: 141 * s)
                    .frame(width: 136 * s, height: 141 * s)
                    .scaleEffect(bounce ? 1.08 : 1, anchor: .bottom)
                    .offset(x: 116 * s, y: (400 - 26 - 141) * s)
                    .onTapGesture { act("pet", "Sevildi, mırladı") }
                hot("Oyna", "circle.circle", x: 212, y: 222, s: s) { act("play", "Oynadınız") }
                hot("Mama", "fork.knife", x: 266, y: 320, s: s) { act("feed", "Mama verildi") }
                hot("Uyut", "moon.fill", x: 12, y: 286, s: s) { act("sleep", "Uykuya daldı") }
            }
        }
        .aspectRatio(358 / 400, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous))
    }

    func hot(_ t: String, _ icon: String, x: CGFloat, y: CGFloat, s: CGFloat, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack(spacing: 4) {
                Image(systemName: icon).font(.system(size: 12, weight: .bold)).foregroundStyle(Color.leaf)
                Text(t).font(.pop(12, .bold)).foregroundStyle(Color.ink)
            }
            .padding(.horizontal, 10).frame(height: 32)
            .background(.white, in: Capsule()).overlay(Capsule().stroke(Color.ink, lineWidth: 1.5))
        }
        .buttonStyle(.plain)
        .offset(x: x * s, y: y * s)
    }

    func bar(_ t: String, _ v: Double, _ c: Color) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack { Text(t).font(.pop(11, .bold)); Spacer(); Text("\(Int(v))").font(.pop(11, .bold)) }
            Bar(value: v / 100, color: c, track: Color.kraft, height: 8)
        }
    }

    func shopCard(_ it: RoomItem) -> some View {
        Button { buy(it) } label: {
            VStack(spacing: 2) {
                Image("item_\(it.key)").resizable().scaledToFit().frame(width: 64, height: 58)
                Text(it.name).font(.pop(12, .bold)).foregroundStyle(Color.ink)
                Text(it.owned ? "Odada" : "\(it.price) pati").font(.pop(11, .bold))
                    .foregroundStyle(it.owned ? Color.darkLeaf : Color.brown)
                    .padding(.horizontal, 8).padding(.vertical, 2)
                    .background(it.owned ? Color(hex: 0xDCE8D6) : Color.kraft, in: Capsule())
            }
            .padding(8).frame(width: 108)
            .background(.white, in: RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(it.owned ? Color.leaf : Color(hex: 0xE3DCCD), lineWidth: it.owned ? 2 : 1.5))
        }
        .buttonStyle(.plain)
        .disabled(it.owned)
    }

    func act(_ action: String, _ msg: String) {
        withAnimation(.spring(response: 0.25, dampingFraction: 0.4)) { bounce = true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { withAnimation { bounce = false } }
        show(msg)
        m.run { try await API.shared.feedPet(action) }
    }
    func buy(_ it: RoomItem) {
        Task {
            do { room = try await API.shared.buyRoomItem(it.key); show("\(it.name) odaya kondu") }
            catch { show(error.localizedDescription) }
        }
    }
    func show(_ t: String) {
        withAnimation { toast = t }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.8) { withAnimation { if toast == t { toast = nil } } }
    }
    func load() async { room = (try? await API.shared.room()) ?? room }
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
