import SwiftUI
import MapKit

// MARK: - Kök

struct RootView: View {
    @EnvironmentObject var m: AppModel
    @State private var tab = "ana"
    var body: some View {
        Group {
            if m.paired {
                TabView(selection: $tab) {
                    NavigationStack { HomeView() }.tabItem { Label("Ana sayfa", systemImage: "house.fill") }.tag("ana")
                    PhotoDayView().tabItem { Label("Fotoğraf", systemImage: "camera.fill") }.tag("foto")
                    NavigationStack { AjandaView() }.tabItem { Label("Ajanda", systemImage: "calendar") }.tag("ajanda")
                    NavigationStack { FilmView() }.tabItem { Label("Filmler", systemImage: "film") }.tag("film")
                    NavigationStack { MapScreen() }.tabItem { Label("Harita", systemImage: "mappin.and.ellipse") }.tag("harita")
                }
                // widget'tan gelen yasya://foto gibi bağlantılar ilgili sekmeyi açar
                .onOpenURL { url in if url.scheme == "yasya", let h = url.host, ["ana", "foto", "ajanda", "film", "harita"].contains(h) { tab = h } }
            } else {
                PairView()
            }
        }
        .alert("Bir sorun var", isPresented: Binding(get: { m.error != nil }, set: { if !$0 { m.error = nil } })) {
            Button("Tamam", role: .cancel) {}
        } message: { Text(m.error ?? "") }
    }
}

struct Screen<Content: View>: View {
    var title: String
    @ViewBuilder var content: Content
    @EnvironmentObject var m: AppModel
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if !title.isEmpty { Text(title).font(.pop(28, .heavy)).foregroundStyle(Color.ink).padding(.top, 8) }
                content
            }
            .padding(.horizontal, 18).padding(.bottom, 30)
        }
        .background(Color.paper.ignoresSafeArea())
        .refreshable { await m.refresh() }
    }
}

// MARK: - Eşleştirme

struct PairView: View {
    @EnvironmentObject var m: AppModel
    @AppStorage("lastServer") private var server = "https://"
    @State private var code = ""
    @State private var working = false
    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Spacer()
            (Text("yasya").foregroundStyle(Color.ink) + Text(".").foregroundStyle(Color.burg)).font(.pop(44, .heavy))
            Text("Sunucu adresini ve sana verilen eşleştirme kodunu gir.").font(.pop(15)).foregroundStyle(Color.mute)
            field("Sunucu", text: $server, placeholder: "https://yasya.alanadin.com")
                .keyboardType(.URL)
            field("Kod", text: $code, placeholder: "ABC123")
                .textInputAutocapitalization(.characters)
            Button {
                working = true
                Task { await m.pair(server: server, code: code); working = false }
            } label: {
                Text(working ? "Bağlanıyor…" : "Eşleştir").font(.pop(16, .bold)).frame(maxWidth: .infinity).frame(height: 54)
                    .background(Color.burg, in: Capsule()).foregroundStyle(.white)
            }
            .disabled(working || code.count < 4 || !server.hasPrefix("http"))
            Spacer(); Spacer()
        }
        .padding(24)
        .background(Color.paper.ignoresSafeArea())
    }
    func field(_ label: String, text: Binding<String>, placeholder: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.pop(12, .semibold)).foregroundStyle(Color.mute)
            TextField(placeholder, text: text).font(.pop(16, .medium)).autocorrectionDisabled().textInputAutocapitalization(.never)
                .padding(.horizontal, 16).frame(height: 52).background(.white, in: RoundedRectangle(cornerRadius: 14))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.ink, lineWidth: 1.5))
        }
    }
}

// MARK: - Ana sayfa

struct HomeView: View {
    @EnvironmentObject var m: AppModel
    @State private var foodSheet = false
    @State private var otherOpen = false
    @State private var otherText = ""
    var body: some View {
        Screen(title: "") {
            HStack(alignment: .firstTextBaseline) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("\(Config.daysTogether())").font(.pop(96, .heavy)).foregroundStyle(Color.burg).tracking(-4)
                    Text("gündür sevgiliyiz").font(.pop(20, .bold))
                    Text("tanışalı \(daysSinceMet) gün oldu").font(.pop(13)).foregroundStyle(Color.mute)
                }
                Spacer()
            }
            .padding(.top, -30)

            if let st = m.summary?.status?.partner, st.fresh == true {
                VStack(alignment: .leading, spacing: 1) {
                    Label(st.headline(m.name(m.partner)), systemImage: st.symbol).font(.pop(13, .bold)).lineLimit(2)
                        .labelStyle(TightLabel(tint: .burg))
                    if !st.detail.isEmpty { Text(st.detail).font(.pop(11)).foregroundStyle(Color.mute) }
                }
                .padding(.horizontal, 12).padding(.vertical, 7)
                .background(.white, in: UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 4, bottomTrailingRadius: 14, topTrailingRadius: 14))
                .overlay(UnevenRoundedRectangle(topLeadingRadius: 14, bottomLeadingRadius: 4, bottomTrailingRadius: 14, topTrailingRadius: 14).stroke(Color.ink, lineWidth: 1.5))
                .padding(.bottom, -8)
            }
            HStack(spacing: -10) {
                CatImage(key: "\(m.me)-film", height: 120)
                CatImage(key: "\(m.partner)-film", height: 120)
                Spacer()
                if let km = m.summary?.location?.distance?.km {
                    Text(km < 10 ? String(format: "%.1f km", km) : "\(Int(km)) km").font(.pop(15, .heavy))
                        .padding(.horizontal, 12).padding(.vertical, 6).background(.white, in: RoundedRectangle(cornerRadius: 10))
                        .overlay(RoundedRectangle(cornerRadius: 10).stroke(Color.ink, lineWidth: 1.5)).rotationEffect(.degrees(-3))
                }
            }
            .padding(14).background(Color.sage, in: RoundedRectangle(cornerRadius: 22))

            HStack {
                Text(m.partner == "asya" ? "Asya'ya gönder" : "Yasin'e gönder").font(.pop(17, .heavy))
                Spacer()
                if let t = m.summary?.poke?.lastIn?.text { Text(t).font(.pop(11, .bold)).foregroundStyle(Color.burg).lineLimit(1) }
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10), count: 3), spacing: 10) {
                ForEach(PokeKind.allCases) { k in
                    Button { m.run { try await API.shared.poke(k) } } label: {
                        Text(k.title).font(.pop(14, .bold)).frame(maxWidth: .infinity).frame(height: 46)
                            .background(k == .durt ? Color.leaf : .white, in: Capsule())
                            .foregroundStyle(k == .durt ? .white : Color.ink)
                            .overlay(Capsule().stroke(Color.ink, lineWidth: k == .durt ? 0 : 1.5))
                    }
                }
            }

            HStack(alignment: .firstTextBaseline) {
                Text("Haber ver").font(.pop(17, .heavy))
                Spacer()
                Text("\(m.dative(m.partner)) semtinle gider").font(.pop(11)).foregroundStyle(Color.mute)
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
                ForEach(StatusKind.allCases) { k in
                    Button {
                        if k == .diger { otherOpen = true } else { m.sendStatus(k) }
                    } label: {
                        VStack(spacing: 2) {
                            Image(systemName: k.symbol).font(.system(size: 17, weight: .semibold))
                            Text(k == .diger ? "Diğer…" : k.title).font(.pop(10.5, .semibold)).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.85)
                        }
                        .foregroundStyle(Color.ink).frame(maxWidth: .infinity).frame(height: 56)
                        .background(m.summary?.status?.me?.kind == k.rawValue && m.summary?.status?.me?.fresh == true ? Color(hex: 0xF4DDE3) : .white, in: RoundedRectangle(cornerRadius: 14))
                        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color(hex: 0xE3D7C3), lineWidth: 1.5))
                    }
                }
            }

            VStack(alignment: .leading, spacing: 4) {
                Text("Bugün").font(.pop(13, .bold)).foregroundStyle(Color.mute)
                dotted("Adım", "\((m.summary?.steps?.today?[m.me] ?? 0).tr) · \((m.summary?.steps?.today?[m.partner] ?? 0).tr)")
                dotted("Yemek", "\(m.summary?.food?.count(m.me) ?? 0) · \(m.summary?.food?.count(m.partner) ?? 0) öğün")
                dotted("Mısır", m.summary?.pet?.mood ?? "—")
                if let f = m.summary?.films?.today { dotted("Günün filmi", f.displayTitle) }
            }
            .padding(16).background(.white, in: RoundedRectangle(cornerRadius: 16))

            NavigationLink { PetView() } label: {
                HStack(spacing: 12) {
                    CatImage(key: "pet", height: 56)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(m.summary?.pet?.name ?? "Mısır").font(.pop(16, .heavy))
                        Text(m.summary?.pet?.mood ?? "").font(.pop(12)).foregroundStyle(Color.mute)
                    }
                    Spacer()
                    Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold))
                }
                .foregroundStyle(Color.ink).padding(12).background(Color.sage, in: RoundedRectangle(cornerRadius: 16))
            }

            Button { foodSheet = true } label: {
                Label("Ne yedin?", systemImage: "fork.knife").font(.pop(16, .bold)).frame(maxWidth: .infinity).frame(height: 52)
                    .background(Color.burg, in: Capsule()).foregroundStyle(.white)
            }
        }
        .sheet(isPresented: $foodSheet) { FoodSheet().presentationDetents([.medium]) }
        .alert("Ne yapıyorsun?", isPresented: $otherOpen) {
            TextField("Kütüphanedeyim, markete gidiyorum…", text: $otherText)
            Button("Gönder") { m.sendStatus(.diger, text: otherText); otherText = "" }
            Button("Vazgeç", role: .cancel) { otherText = "" }
        } message: { Text("\(m.name(m.partner)) bildirim olarak görecek.") }
    }
    var daysSinceMet: Int { Config.istanbul.dateComponents([.day], from: Config.met, to: .now).day ?? 0 }
    func dotted(_ a: String, _ b: String) -> some View {
        HStack(alignment: .lastTextBaseline, spacing: 6) {
            Text(a).font(.pop(13, .semibold))
            Rectangle().fill(Color(hex: 0xC9BFAE)).frame(height: 1.5).offset(y: -4)
            Text(b).font(.pop(13, .bold)).lineLimit(1)
        }
    }
}

struct FoodSheet: View {
    @EnvironmentObject var m: AppModel
    @Environment(\.dismiss) var dismiss
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Ne yedin?").font(.pop(24, .heavy)).padding(.top, 20)
            Text("Her porsiyon kediye bir lokma").font(.pop(13)).foregroundStyle(Color.mute)
            LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 3), spacing: 12) {
                ForEach(FoodKind.allCases) { k in
                    Button { m.run { try await API.shared.logFood(k) }; dismiss() } label: {
                        VStack(spacing: 0) {
                            Text(k.title).font(.pop(12, .bold)).minimumScaleFactor(0.8).lineLimit(1)
                            Text("\(k.lokma) lokma").font(.pop(10, .semibold)).foregroundStyle(Color.mute)
                        }
                        .foregroundStyle(Color.ink).frame(width: 96, height: 96)
                        .background(Circle().fill(.white))
                        .overlay(Circle().stroke(k == .siparis ? Color.leaf : Color.kraft, lineWidth: 7))
                    }
                }
            }
            Spacer()
        }
        .padding(.horizontal, 20).background(Color.paper)
    }
}

struct CatImage: View {
    var key: String; var height: CGFloat
    var body: some View {
        if let img = CatRenderer.shared.image(key) {
            Image(uiImage: img).resizable().scaledToFit().frame(height: height)
        } else {
            Image(systemName: "cat.fill").resizable().scaledToFit().frame(height: height * 0.6).foregroundStyle(Color.brown).frame(height: height)
        }
    }
}

// MARK: - Mısır

struct PetView: View {
    @EnvironmentObject var m: AppModel
    var body: some View {
        let p = m.summary?.pet
        Screen(title: p?.name ?? "Mısır") {
            VStack(spacing: 6) {
                CatImage(key: "pet", height: 220)
                Text(p?.mood ?? "").font(.pop(17, .bold)).foregroundStyle(Color.burg)
            }
            .frame(maxWidth: .infinity).padding(.vertical, 18).background(Color.sage, in: RoundedRectangle(cornerRadius: 24))
            VStack(spacing: 10) {
                stat("Tokluk", p?.fullness ?? 0, .burg)
                stat("Mutluluk", p?.happiness ?? 0, .leaf)
                stat("Enerji", p?.energy ?? 0, .brown)
            }
            .padding(16).background(.white, in: RoundedRectangle(cornerRadius: 16))
            HStack(spacing: 10) {
                action("Mama", "feed", .burg); action("Oyna", "play", .leaf); action("Sev", "pet", .brown)
            }
        }
    }
    func stat(_ t: String, _ v: Double, _ c: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack { Text(t).font(.pop(13, .semibold)); Spacer(); Text("\(Int(v))").font(.pop(13, .bold)) }
            Bar(value: v / 100, color: c, track: Color.paper, height: 10)
        }
    }
    func action(_ t: String, _ a: String, _ c: Color) -> some View {
        Button { m.run { try await API.shared.feedPet(a) } } label: {
            Text(t).font(.pop(15, .bold)).frame(maxWidth: .infinity).frame(height: 50).background(c, in: Capsule()).foregroundStyle(.white)
        }
    }
}

// MARK: - Filmler

struct FilmView: View {
    @EnvironmentObject var m: AppModel
    @State private var tonight: Film?
    var body: some View {
        Screen(title: "Filmler") {
            NavigationLink { ClubView() } label: {
                HStack(spacing: 12) {
                    Image(systemName: "popcorn.fill").font(.system(size: 22)).foregroundStyle(Color.pinkSoft)
                    VStack(alignment: .leading, spacing: 1) {
                        Text("Film kulübü").font(.pop(16, .heavy))
                        Text("Haftanın filmi, puanlar, Yasya ödülleri").font(.pop(11)).foregroundStyle(Color.pinkSoft)
                    }
                    Spacer()
                    Image(systemName: "chevron.right").font(.system(size: 14, weight: .bold))
                }
                .foregroundStyle(.white).padding(14).background(Color.burg, in: RoundedRectangle(cornerRadius: 18))
            }
            if let f = m.summary?.films?.today { card("Günün filmi", f, .burg) }
            Button { Task { tonight = try? await API.shared.get("/films/tonight?max=150") } } label: {
                Label("Bu akşam ne izlesek?", systemImage: "dice.fill").font(.pop(16, .bold)).frame(maxWidth: .infinity).frame(height: 52)
                    .background(Color.ink, in: Capsule()).foregroundStyle(.white)
            }
            if let t = tonight { card("Bu akşam", t, .darkLeaf) }
            HStack(spacing: 12) {
                VStack { CatImage(key: "asya-film", height: 110); Text("Asya · \(Int(m.summary?.cats?["asya"]?.weights?["film"]?.value ?? 0)) film").font(.pop(12, .bold)) }
                VStack { CatImage(key: "yasin-film", height: 110); Text("Yasin · \(Int(m.summary?.cats?["yasin"]?.weights?["film"]?.value ?? 0)) film").font(.pop(12, .bold)) }
            }
            .frame(maxWidth: .infinity).padding(14).background(Color.kraft, in: RoundedRectangle(cornerRadius: 20))
        }
    }
    func card(_ label: String, _ f: Film, _ bg: Color) -> some View {
        Link(destination: URL(string: "https://letterboxd.com/film/\(f.slug)/")!) {
            HStack(alignment: .top, spacing: 14) {
                AsyncImage(url: f.poster_url.flatMap(URL.init(string:))) { $0.resizable().scaledToFill() } placeholder: { Color.ink }
                    .frame(width: 92, height: 138).clipShape(RoundedRectangle(cornerRadius: 6))
                VStack(alignment: .leading, spacing: 4) {
                    SectionLabel(text: label, color: .pinkSoft)
                    Text(f.displayTitle).font(.pop(19, .heavy)).multilineTextAlignment(.leading)
                    Text([f.year.map(String.init), f.runtime.map { "\($0) dk" }].compactMap { $0 }.joined(separator: " · ")).font(.pop(13)).foregroundStyle(Color.pinkSoft)
                    ForEach(f.reasons ?? [], id: \.self) { Text($0).font(.pop(12, .medium)) }
                }
                .foregroundStyle(.white)
                Spacer(minLength: 0)
            }
            .padding(14).background(bg, in: RoundedRectangle(cornerRadius: 20))
        }
    }
}

// MARK: - Harita

struct MapScreen: View {
    @EnvironmentObject var m: AppModel
    @State private var camera: MapCameraPosition = .region(MKCoordinateRegion(center: .init(latitude: 41.03, longitude: 28.98), span: .init(latitudeDelta: 0.35, longitudeDelta: 0.5)))
    struct Spot: Identifiable { var id: String { name }; let name: String; let lat: Double; let lng: Double }
    let spots = [Spot(name: "Kadıköy", lat: 40.990, lng: 29.026), Spot(name: "Beşiktaş", lat: 41.043, lng: 29.007), Spot(name: "Taksim", lat: 41.037, lng: 28.987)]
    var body: some View {
        ZStack(alignment: .top) {
            Map(position: $camera) {
                ForEach(spots) { s in
                    Annotation(s.name, coordinate: .init(latitude: s.lat, longitude: s.lng)) {
                        Circle().fill(.white).frame(width: 14, height: 14).overlay(Circle().stroke(Color.burg, lineWidth: 3))
                    }
                }
                if let p = m.summary?.location?.partner, p.known, let lat = p.lat, let lng = p.lng {
                    Annotation(m.name(p.user), coordinate: .init(latitude: lat, longitude: lng)) {
                        CatImage(key: "\(p.user)-steps", height: 54).background(Circle().fill(.white)).clipShape(Circle())
                            .overlay(Circle().stroke(Color.of(p.user), lineWidth: 3))
                    }
                }
                UserAnnotation()
            }
            .mapStyle(.standard(pointsOfInterest: .excludingAll))
            .ignoresSafeArea(edges: .top)

            HStack {
                Text("Haritamız").font(.pop(20, .heavy)).padding(.horizontal, 14).padding(.vertical, 6).background(.white, in: RoundedRectangle(cornerRadius: 14))
                Spacer()
                NavigationLink { PassportView() } label: {
                    Image(systemName: "book.closed.fill").font(.system(size: 16)).foregroundStyle(.white).frame(width: 40, height: 40).background(Color.burg, in: Circle())
                }
                Button { LocationSync.shared.start() } label: {
                    Text("Konumumu paylaş").font(.pop(13, .bold)).padding(.horizontal, 14).frame(height: 40).background(Color.leaf, in: Capsule()).foregroundStyle(.white)
                }
            }
            .padding(16)
        }
        .safeAreaInset(edge: .bottom) {
            HStack {
                if let d = m.summary?.location?.distance, let km = d.km {
                    Text(d.together == true ? "Birliktesiniz" : "Aranız \(km < 10 ? String(format: "%.1f", km) : String(Int(km))) km").font(.pop(15, .heavy))
                } else {
                    Text("İkiniz de konum paylaşınca mesafe görünür").font(.pop(13, .medium)).foregroundStyle(Color.mute)
                }
                Spacer()
                if let dist = m.summary?.location?.partner?.district { Text("\(m.name(m.partner)) · \(dist)").font(.pop(12, .bold)).foregroundStyle(Color.burg) }
            }
            .padding(16).background(Color.paper)
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}

/// Simge + yazı, aralarında az boşluk
struct TightLabel: LabelStyle {
    var tint: Color = .ink
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 5) { configuration.icon.foregroundStyle(tint).font(.system(size: 12, weight: .bold)); configuration.title }
    }
}
