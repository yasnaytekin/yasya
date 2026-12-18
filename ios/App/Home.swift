import SwiftUI

// MARK: - Kök: koyu hap alt menü + itilen ekranlar

enum Tab: String, CaseIterable { case ana, harita, yemek, adim, film }
enum Route: Hashable { case pet, ajanda, foto, pasaport, kulup, gardirop, anilar }

struct RootView: View {
    @EnvironmentObject var m: AppModel
    @State private var tab: Tab = .ana
    @State private var path = NavigationPath()

    var body: some View {
        Group {
            if m.paired {
                NavigationStack(path: $path) {
                    ZStack(alignment: .bottom) {
                        content
                            .frame(maxWidth: .infinity, maxHeight: .infinity)
                            .safeAreaPadding(.bottom, 72)
                        DarkNav(tab: $tab).padding(.horizontal, 12).padding(.bottom, 2)
                    }
                    .overlay(alignment: .top) { NoticeBar() }
                    .background(Color.paper.ignoresSafeArea())
                    .toolbar(.hidden, for: .navigationBar)
                    .navigationDestination(for: Route.self) { r in
                        switch r {
                        case .pet: PetView().track("Yavrunun odası")
                        case .ajanda: AjandaView().track("Ajanda")
                        case .foto: PhotoDayView().track("Günün fotoğrafı")
                        case .pasaport: PassportView().track("Pasaport")
                        case .kulup: ClubView().track("Film kulübü")
                        case .gardirop: WardrobeView().track("Gardırop")
                        case .anilar: MemoriesView().track("Anı kutusu")
                        }
                    }
                }
                .tint(.burg)
                .onOpenURL { url in
                    guard url.scheme == "yasya", let h = url.host else { return }
                    Tracker.shared.widgetOpened(h)
                    open(h)
                }
                .task {
                    if let p = UserDefaults.standard.string(forKey: "demoPage") { open(p) }
                }
            } else {
                PairView()
            }
        }
        .alert("Bir sorun var", isPresented: Binding(get: { m.error != nil }, set: { if !$0 { m.error = nil } })) {
            Button("Tamam", role: .cancel) {}
        } message: { Text(m.error ?? "") }
    }

    func open(_ h: String) {
        path = NavigationPath()
        switch h {
        case "foto": path.append(Route.foto)
        case "ajanda": path.append(Route.ajanda)
        case "misir": path.append(Route.pet)
        case "anilar": path.append(Route.anilar)
        case "pasaport": path.append(Route.pasaport)
        case "kulup": path.append(Route.kulup)
        case "gardirop": path.append(Route.gardirop)
        case "film": tab = .film
        case "yemek": tab = .yemek
        case "adim": tab = .adim
        case "harita": tab = .harita
        default: tab = .ana
        }
    }

    @ViewBuilder var content: some View {
        switch tab {
        case .ana: HomeView(go: { path.append($0) }).track("Ana sayfa")
        case .harita: MapScreen(go: { path.append($0) }).track("Harita")
        case .yemek: FoodView().track("Yemek")
        case .adim: StepsView().track("Adım")
        case .film: FilmView(go: { path.append($0) }).track("Filmler")
        }
    }
}

struct DarkNav: View {
    @Binding var tab: Tab
    struct Item: Identifiable { let id: Tab; let label: String; let icon: String }
    let items = [Item(id: .ana, label: "Ana sayfa", icon: "house"), Item(id: .harita, label: "Harita", icon: "mappin.and.ellipse"),
                 Item(id: .yemek, label: "Yemek", icon: "circle.circle"), Item(id: .adim, label: "Adım", icon: "shoeprints.fill"),
                 Item(id: .film, label: "Filmler", icon: "film")]
    var body: some View {
        HStack(spacing: 2) {
            ForEach(items) { it in
                let t = it.id, label = it.label, icon = it.icon
                Button { withAnimation(.snappy(duration: 0.25)) { tab = t } } label: {
                    VStack(spacing: 1) {
                        Image(systemName: icon).font(.system(size: 17, weight: .semibold))
                        Text(label).font(.pop(10, .semibold)).lineLimit(1)
                    }
                    .foregroundStyle(tab == t ? Color.white : Color.kraft)
                    .frame(maxWidth: .infinity).frame(height: 50)
                    .background(tab == t ? Color.leaf : .clear, in: Capsule())
                }
                .buttonStyle(.plain)
            }
        }
        .padding(6)
        .background(Color.ink, in: Capsule())
        .shadow(color: .black.opacity(0.18), radius: 12, y: 6)
    }
}

// MARK: - Ana sayfa (tasarımdaki gibi)

struct HomeView: View {
    @EnvironmentObject var m: AppModel
    var go: (Route) -> Void
    @State private var otherOpen = false
    @State private var otherText = ""
    @State private var sent: PokeKind?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                header
                hero
                SofaCard().padding(.top, 6)
                pokes.padding(.top, 14)
                haberVer.padding(.top, 14)
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 16)
        }
        .scrollIndicators(.hidden)
        .background(Color.paper.ignoresSafeArea())
        .overlay(alignment: .trailing) { WaterEdge() }   // su sayacı: sağ kenarın ortası
        .refreshable { await m.refresh() }
        .alert("Ne yapıyorsun?", isPresented: $otherOpen) {
            TextField("Kütüphanedeyim, markete gidiyorum…", text: $otherText)
            Button("Gönder") { m.sendStatus(.diger, text: otherText); otherText = "" }
            Button("Vazgeç", role: .cancel) { otherText = "" }
        } message: { Text("\(m.name(m.partner)) bildirim olarak görecek.") }
    }

    var header: some View {
        HStack(spacing: 6) {
            (Text("yasya").foregroundStyle(Color.ink) + Text(".").foregroundStyle(Color.burg)).font(.pop(22, .heavy))
            Spacer()
            Button { go(.pet) } label: {
                Label(m.summary?.pet?.name ?? "Rıfkıcan", systemImage: "pawprint.fill").font(.pop(13, .bold)).foregroundStyle(Color.ink)
                    .padding(.horizontal, 11).frame(height: 36).background(Color.kraft, in: Capsule())
            }
            circle("photo.stack") { go(.anilar) }
            circle("tshirt") { go(.gardirop) }
            circle("calendar") { go(.ajanda) }
            circle("camera") { go(.foto) }
        }
        .padding(.top, 4)
    }
    func circle(_ icon: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).font(.system(size: 15, weight: .semibold)).foregroundStyle(Color.ink)
                .frame(width: 36, height: 36).background(Color.kraft, in: Circle())
        }
    }

    var hero: some View {
        ZStack(alignment: .topTrailing) {
            VStack(alignment: .leading, spacing: 0) {
                Text("\(Config.daysTogether())").font(.pop(112, .heavy)).foregroundStyle(Color.burg).tracking(-6)
                    .padding(.top, -16).padding(.bottom, -40)
                Text("gündür sevgiliyiz").font(.pop(20, .bold)).foregroundStyle(Color.ink)
                Text("tanışalı \(daysSinceMet) gün oldu").font(.pop(13)).foregroundStyle(Color.mute)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Polaroid().onTapGesture { go(.foto) }.offset(x: -6, y: 4)
        }
        .frame(height: 168)
    }
    var daysSinceMet: Int { Config.istanbul.dateComponents([.day], from: Config.met, to: .now).day ?? 0 }

    var pokes: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline) {
                Text(m.partner == "asya" ? "Asya'ya gönder" : "Yasin'e gönder").font(.pop(16, .bold))
                Spacer()
                if let l = m.summary?.poke?.lastIn, let t = l.text, (l.minutesAgo ?? 9999) < 720 {
                    Text("\(t) · \(ago(l.minutesAgo ?? 0))").font(.pop(12, .semibold)).foregroundStyle(Color.burg).lineLimit(1)
                }
            }
            let rot: [Double] = [-2, 1.5, -1, 1.5, -1.5, 2]
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 8) {
                ForEach(Array(PokeKind.allCases.enumerated()), id: \.offset) { i, k in
                    let on = k == (sent ?? .durt)
                    Button {
                        Sound.pop(); Tracker.shared.tap("dürt.\(k.rawValue)")
                        withAnimation(.spring(response: 0.25)) { sent = k }
                        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { if sent == k { withAnimation { sent = nil } } }
                        m.run(done: "\(m.dative(m.partner)) gönderildi: \(k.title)", sound: false) { try await API.shared.poke(k) }
                    } label: {
                        Text(k.title).font(.pop(14, .bold)).lineLimit(1).minimumScaleFactor(0.7).padding(.horizontal, 8).frame(maxWidth: .infinity).frame(height: 46)
                            .foregroundStyle(on ? .white : Color.ink)
                            .background(on ? Color.leaf : .white, in: Capsule())
                            .overlay(Capsule().stroke(Color.ink, lineWidth: on ? 0 : 1.5))
                            .scaleEffect(sent == k ? 1.06 : 1)
                            .rotationEffect(.degrees(rot[i]))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    var haberVer: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline) {
                Text("Haber ver").font(.pop(16, .bold))
                Spacer()
                Text("\(m.dative(m.partner)) semtinle birlikte gider").font(.pop(12)).foregroundStyle(Color.mute)
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
                ForEach(StatusKind.allCases) { k in
                    let on = m.summary?.status?.me?.kind == k.rawValue && m.summary?.status?.me?.fresh == true
                    Button { Tracker.shared.tap("haber.\(k.rawValue)"); if k == .diger { otherOpen = true } else { Sound.tap(); m.sendStatus(k) } } label: {
                        VStack(spacing: 2) {
                            Image(systemName: k.outline).font(.system(size: 17, weight: .regular))
                            Text(k == .diger ? "Diğer…" : k.title).font(.pop(10.5, .semibold)).multilineTextAlignment(.center)
                                .lineLimit(2).minimumScaleFactor(0.8)
                        }
                        .foregroundStyle(Color.ink).frame(maxWidth: .infinity).frame(height: 56)
                        .background(on ? Color(hex: 0xF4DDE3) : .white, in: RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(on ? Color.burg : Color(hex: 0xE3D7C3), lineWidth: 1.5))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }
}

func ago(_ min: Int) -> String { min < 1 ? "şimdi" : min < 60 ? "\(min) dk" : min < 1440 ? "\(min / 60) sa" : "\(min / 1440) gün" }

/// Sağ üstteki polaroid: karşı tarafın bugün attığı fotoğraflar üst üste (en yenisi üstte).
/// Henüz atmadıysa ilk buluşma fotoğrafı (21 Ekim); attı ama sen atmadıysan kilitli polaroid.
struct Polaroid: View {
    @EnvironmentObject var m: AppModel
    var body: some View {
        let theirs = (m.summary?.photos?.all ?? []).filter { $0.user == m.partner }
        let open = theirs.filter { !$0.locked }
        let locked = !theirs.isEmpty && open.isEmpty
        let stack = Array(open.suffix(3))
        ZStack(alignment: .topTrailing) {
            ForEach(Array(stack.dropLast().enumerated()), id: \.element.uid) { i, p in
                card(url: p.url, label: " ").rotationEffect(.degrees(i == 0 ? -8 : 10)).offset(x: i == 0 ? -10 : 8, y: 3)
            }
            if let top = stack.last {
                card(url: top.url, label: (top.caption?.isEmpty == false ? top.caption! : "\(m.name(m.partner)) · \(timeOfISO(top.at))"),
                     badge: (top.reactions ?? []).compactMap(\.e).suffix(3).joined())
                    .rotationEffect(.degrees(5))
            } else if locked {
                card(url: nil, label: "\(m.name(m.partner)) attı", locked: true).rotationEffect(.degrees(5))
            } else {
                card(url: "/cover.jpg", label: "21.10.2026").rotationEffect(.degrees(5))
            }
            if open.count > 1 {
                Text("\(open.count) an").font(.pop(10, .heavy)).foregroundStyle(.white).padding(.horizontal, 7).padding(.vertical, 2)
                    .background(Color.burg, in: Capsule()).offset(x: 6, y: -6)
            }
        }
    }

    func card(url: String?, label: String, locked: Bool = false, badge: String = "") -> some View {
        VStack(spacing: 0) {
            ZStack(alignment: .bottomTrailing) {
                if locked {
                    Color.kraft.overlay(VStack(spacing: 3) {
                        Image(systemName: "lock.fill").foregroundStyle(Color.mute)
                        Text("Sen de at,\naçılsın").font(.pop(10, .bold)).multilineTextAlignment(.center).foregroundStyle(Color.mute)
                    })
                } else {
                    AsyncImage(url: API.shared.imageURL(url)) { $0.resizable().scaledToFill() } placeholder: {
                        Color.kraft.overlay(Image(systemName: "camera").foregroundStyle(Color.mute))
                    }
                }
                if !badge.isEmpty { Text(badge).font(.system(size: 11)).padding(.horizontal, 4).background(.white, in: Capsule()).padding(3) }
            }
            .frame(width: 104, height: 112).clipped()
            Text(label).font(.pop(11, .medium).italic()).foregroundStyle(Color.ink).lineLimit(1).frame(width: 104, height: 22)
        }
        .padding(.horizontal, 7).padding(.top, 7)
        .background(.white)
        .overlay(Rectangle().stroke(Color(hex: 0xE3DCCD), lineWidth: 1))
        .overlay(alignment: .top) { Rectangle().fill(Color.leaf.opacity(0.45)).frame(width: 54, height: 18).rotationEffect(.degrees(-7)).offset(y: -9) }
    }
}

/// Kanepede oturan iki kedi, aradaki mesafe ve karşı tarafın son haberi
struct SofaCard: View {
    @EnvironmentObject var m: AppModel
    var body: some View {
        let s = m.summary
        GeometryReader { g in
            let w = g.size.width
            ZStack(alignment: .topLeading) {
                Color.sage
                // salon: arka plan, koltuk ve hareketli kediler (sunucudan)
                HomeSceneView().frame(width: w, height: 212)
                // mesafe
                Path { p in p.move(to: CGPoint(x: w * 0.31, y: 58)); p.addQuadCurve(to: CGPoint(x: w * 0.69, y: 58), control: CGPoint(x: w / 2, y: 96)) }
                    .stroke(Color.ink, style: StrokeStyle(lineWidth: 2, dash: [5, 5]))
                if let km = s?.location?.distance?.km {
                    Text(km < 10 ? String(format: "%.1f km", km).replacingOccurrences(of: ".", with: ",") : "\(Int(km)) km")
                        .font(.pop(12, .bold)).foregroundStyle(Color.ink)
                        .padding(.horizontal, 10).padding(.vertical, 3)
                        .background(.white, in: RoundedRectangle(cornerRadius: 8))
                        .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.ink, lineWidth: 1.5))
                        .rotationEffect(.degrees(-3)).position(x: w / 2, y: 74)
                }
                // karşı tarafın son haberi (konuşma balonu)
                if let st = s?.status?.partner, st.fresh == true {
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(spacing: 4) {
                            Image(systemName: StatusKind(rawValue: st.kind)?.outline ?? "text.bubble").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.burg)
                            Text(st.kind == "diger" ? (st.text ?? "") : (StatusKind(rawValue: st.kind)?.title ?? "")).font(.pop(11, .bold)).lineLimit(1)
                        }
                        Text(st.detail).font(.pop(10)).foregroundStyle(Color.mute).lineLimit(1)
                    }
                    .foregroundStyle(Color.ink)
                    .padding(.horizontal, 9).padding(.vertical, 4)
                    .background(.white, in: UnevenRoundedRectangle(topLeadingRadius: 12, bottomLeadingRadius: 3, bottomTrailingRadius: 12, topTrailingRadius: 12))
                    .overlay(UnevenRoundedRectangle(topLeadingRadius: 12, bottomLeadingRadius: 3, bottomTrailingRadius: 12, topTrailingRadius: 12).stroke(Color.ink, lineWidth: 1.5))
                    .frame(maxWidth: 170, alignment: .leading)
                    .offset(x: 14, y: 12)
                }
                // isimler
                VStack(alignment: .leading, spacing: 3) {
                    BatteryChip(b: (s?.battery?["asya"]) ?? nil)
                    Text("Asya · \(label("asya"))").font(.pop(10, .bold)).foregroundStyle(Color.ink)
                        .padding(.horizontal, 8).padding(.vertical, 2).background(.white.opacity(0.85), in: Capsule())
                }
                .frame(width: w - 24, height: 212 - 6, alignment: .bottomLeading).position(x: w / 2, y: 106)
                    .allowsHitTesting(false)
                VStack(alignment: .trailing, spacing: 3) {
                    BatteryChip(b: (s?.battery?["yasin"]) ?? nil)
                    Text("Yasin · \(label("yasin"))").font(.pop(10, .bold)).foregroundStyle(Color.ink)
                        .padding(.horizontal, 8).padding(.vertical, 2).background(.white.opacity(0.85), in: Capsule())
                }
                .frame(width: w - 24, height: 212 - 6, alignment: .bottomTrailing).position(x: w / 2, y: 106)
                    .allowsHitTesting(false)
            }
        }
        .frame(height: 212)
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
    }
    func label(_ u: String) -> String { (m.summary?.cats?[u]?.weights?["film"]?.label ?? "").lowercased(with: Locale(identifier: "tr_TR")) }
}


/// Üstte kısa süre görünen "gönderildi" şeridi
struct NoticeBar: View {
    @EnvironmentObject var m: AppModel
    var body: some View {
        if let t = m.notice {
            HStack(spacing: 8) {
                Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.pinkSoft)
                Text(t).font(.pop(13, .bold)).foregroundStyle(.white).lineLimit(1)
            }
            .padding(.horizontal, 16).frame(height: 40)
            .background(Color.ink, in: Capsule())
            .padding(.top, 6)
            .transition(.move(edge: .top).combined(with: .opacity))
        }
    }
}
