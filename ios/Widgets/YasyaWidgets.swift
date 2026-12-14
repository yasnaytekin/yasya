import WidgetKit
import SwiftUI
import AppIntents

// MARK: - Veri

struct YasyaEntry: TimelineEntry {
    let date: Date
    let summary: Summary?
    let poster: UIImage?
    let petImage: UIImage?
    let stepsCat: UIImage?
    var myPhoto: UIImage? = nil
    var partnerPhoto: UIImage? = nil
    /// kedi resimleri (asya-film, yasin-steps, pet…) ve afişler (tonight, lastNight, cross0…)
    var images: [String: UIImage] = [:]
    var paired: Bool { summary != nil }
    func img(_ k: String) -> UIImage? { images[k] }
}

struct YasyaProvider: TimelineProvider {
    func placeholder(in context: Context) -> YasyaEntry { YasyaEntry(date: .now, summary: .sample, poster: nil, petImage: nil, stepsCat: nil) }

    func getSnapshot(in context: Context, completion: @escaping (YasyaEntry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        Task { completion(await load()) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<YasyaEntry>) -> Void) {
        Task {
            let e = await load()
            // 30 dakikada bir kendiliğinden; dürtme/yemek/mama gibi olaylarda sunucu itmesiyle hemen
            completion(Timeline(entries: [e], policy: .after(.now.addingTimeInterval(30 * 60))))
        }
    }

    /// Widget'ın süresi kısıtlı: önce diskteki önbelleği kullan, ağdan gelenleri paralel ve kısa zaman aşımıyla indir.
    private func load() async -> YasyaEntry {
        guard Store.isPaired else { return YasyaEntry(date: .now, summary: nil, poster: nil, petImage: nil, stepsCat: nil) }
        let s = await withTimeout(6) { try? await API.shared.summary() } ?? Store.lastSummary

        var images: [String: UIImage] = [:]
        for u in ["asya", "yasin"] { for k in ["film", "food", "steps"] { if let i = Self.thumb(Store.image("\(u)-\(k)"), 270, 280) { images["\(u)-\(k)"] = i } } }
        let petImg = Self.thumb(Store.image("pet"), 270, 280)
        if let petImg { images["pet"] = petImg }
        let leader = s?.steps?.leader ?? s?.me ?? "yasin"

        // afişler (önbellekli) ve günün fotoğrafları: hepsi aynı anda
        var urls: [String: String] = [:]
        if let u = s?.films?.today?.poster_url { urls["today"] = u }
        if let u = s?.films?.tonight?.poster_url { urls["tonight"] = u }
        if let u = s?.films?.lastNight?.poster_url { urls["lastNight"] = u }
        for (n, c) in (s?.films?.crossover ?? []).prefix(4).enumerated() { if let u = c.poster_url { urls["cross\(n)"] = u } }
        let posters: [String: UIImage] = await withTaskGroup(of: (String, UIImage?).self) { g in
            for (k, u) in urls { g.addTask { (k, Self.thumb(await Store.cachedImageData(u, timeout: 4), 120, 180)) } }
            var out: [String: UIImage] = [:]
            for await (k, i) in g { if let i { out[k] = i } }
            return out
        }
        images.merge(posters) { a, _ in a }

        async let mine = photo(s, s?.me)
        async let theirs = photo(s, s?.partner)
        return YasyaEntry(date: .now, summary: s, poster: posters["today"], petImage: petImg, stepsCat: images["\(leader)-steps"],
                          myPhoto: await mine, partnerPhoto: await theirs, images: images)
    }

    static func thumb(_ d: Data?, _ w: CGFloat, _ h: CGFloat) -> UIImage? { d.flatMap(UIImage.init(data:))?.preparingThumbnail(of: CGSize(width: w, height: h)) }

    private func photo(_ s: Summary?, _ u: String?) async -> UIImage? {
        guard let u, let shot = s?.photos?.of(u), !shot.locked, let url = API.shared.imageURL(shot.url) else { return nil }
        var req = URLRequest(url: url); req.timeoutInterval = 4
        guard let res = try? await URLSession.shared.data(for: req) else { return nil }
        return UIImage(data: res.0)?.preparingThumbnail(of: CGSize(width: 160, height: 140))
    }
}

/// İş verilen sürede bitmezse nil döner (widget zaman aşımına düşmesin)
func withTimeout<T: Sendable>(_ seconds: Double, _ work: @escaping @Sendable () async -> T?) async -> T? {
    await withTaskGroup(of: T?.self) { g in
        g.addTask { await work() }
        g.addTask { try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)); return nil }
        let first = await g.next() ?? nil
        g.cancelAll()
        return first
    }
}

// MARK: - Büyük widget: adım + yemek + Mısır + günün filmi

struct BigWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            VStack(spacing: 6) {
                StatusRow(s: s, fallback: header(s))
                PhotoRow(s: s, mine: e.myPhoto, theirs: e.partnerPhoto)
                Grid(horizontalSpacing: 8, verticalSpacing: 8) {
                    GridRow { StepsCell(s: s, cat: e.stepsCat); FoodCell(s: s) }
                    GridRow { PetCell(pet: s.pet, image: e.petImage); FilmCell(film: s.films?.today, poster: e.poster) }
                }
            }
            .padding(10)
        } else {
            VStack(spacing: 6) {
                Text("yasya.").font(.pop(22, .heavy)).foregroundStyle(Color.ink)
                Text("Uygulamayı açıp eşleştirme kodunu gir").font(.pop(12, .medium)).foregroundStyle(Color.mute)
            }
        }
    }
    func header(_ s: Summary) -> String {
        var t = "\(Config.daysTogether(e.date)) gündür birlikte"
        if let km = s.location?.distance?.km { t += km < 10 ? String(format: " · %.1f km", km).replacingOccurrences(of: ".", with: ",") : " · \(Int(km)) km" }
        if s.location?.distance?.together == true { t = "Şu an birliktesiniz" }
        return t
    }
}

private struct Cell<Content: View>: View {
    var bg: Color; var stroke: Color? = nil
    @ViewBuilder var content: Content
    var body: some View {
        content
            .padding(.horizontal, 10).padding(.vertical, 8)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(bg, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay { if let stroke { RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(stroke, lineWidth: 1.5) } }
    }
}

private struct StepsCell: View {
    let s: Summary; let cat: UIImage?
    var body: some View {
        let a = s.steps?.today?["asya"] ?? 0, y = s.steps?.today?["yasin"] ?? 0, mx = Double(max(a, y, 1))
        Cell(bg: .ink) {
            ZStack(alignment: .bottomTrailing) {
                VStack(alignment: .leading, spacing: 4) {
                    SectionLabel(text: "Adım · bugün", color: Color(hex: 0xCDBFAE))
                    row("Yasin", y, Color(hex: 0xE8A75A), Double(y) / mx).padding(.top, 2)
                    row("Asya", a, Color(hex: 0xE39AAE), Double(a) / mx)
                    Spacer(minLength: 0)
                    Text(lead(a, y)).font(.pop(10)).foregroundStyle(Color(hex: 0xCDBFAE)).lineLimit(2)
                        .padding(.trailing, cat == nil ? 0 : 36).lineLimit(1)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                if let cat { Image(uiImage: cat).resizable().scaledToFit().frame(width: 48).offset(x: 6, y: 8) }
            }
        }
    }
    func row(_ n: String, _ v: Int, _ c: Color, _ f: Double) -> some View {
        VStack(spacing: 3) {
            HStack { Text(n).font(.pop(11, .semibold)); Spacer(); Text(v.tr).font(.pop(11, .heavy)) }.foregroundStyle(.white)
            Bar(value: f, color: c, track: Color(hex: 0x4A3B34))
        }
    }
    func lead(_ a: Int, _ y: Int) -> String {
        if a == y { return a == 0 ? "Henüz kimse yürümedi" : "Berabere" }
        let (w, d) = a > y ? ("Asya", a - y) : ("Yasin", y - a)
        return "\(w) \(d.tr) adım önde"
    }
}

private struct FoodCell: View {
    let s: Summary
    var body: some View {
        Cell(bg: .white, stroke: Color(hex: 0xE6DDCC)) {
            VStack(alignment: .leading, spacing: 6) {
                SectionLabel(text: "Yemek · bugün", color: .brown)
                row("Asya", s.food?.count("asya") ?? 0, .burg).padding(.top, 2)
                row("Yasin", s.food?.count("yasin") ?? 0, .leaf)
                Spacer(minLength: 0)
                HStack(spacing: 5) {
                    Button(intent: LogFoodIntent(kind: .ev)) { Text("+ Ev").font(.pop(10, .bold)).foregroundStyle(Color.ink).padding(.horizontal, 8).frame(height: 26).background(Color.kraft, in: Capsule()) }
                    Button(intent: LogFoodIntent(kind: .siparis)) { Text("+ Sipariş").font(.pop(10, .bold)).foregroundStyle(.white).padding(.horizontal, 8).frame(height: 26).background(Color.leaf, in: Capsule()) }
                }
                .buttonStyle(.plain)
            }
        }
    }
    var note: String {
        if s.food?.ordered(s.partner) == true { return "\(s.name(s.partner)) bugün sipariş verdi" }
        if s.food?.ordered(s.me) == true { return "Bugün sipariş verdin" }
        return "Tek dokunuşla kaydet"
    }
    func row(_ n: String, _ count: Int, _ c: Color) -> some View {
        HStack {
            Text(n).font(.pop(12, .bold)).foregroundStyle(Color.ink)
            Spacer()
            HStack(spacing: 3) {
                ForEach(0..<min(count, 6), id: \.self) { _ in Circle().fill(c).frame(width: 9, height: 9) }
                if count == 0 { Text("—").font(.pop(11)).foregroundStyle(Color.mute) }
            }
        }
    }
}

private struct PetCell: View {
    let pet: PetInfo?; let image: UIImage?
    var body: some View {
        Cell(bg: .sage) {
            VStack(alignment: .leading, spacing: 0) {
                SectionLabel(text: (pet?.name ?? "Rıfkıcan") + (pet?.isHungry == true ? " · acıktı" : ""), color: .darkLeaf)
                HStack(alignment: .center, spacing: 6) {
                    Group {
                        if let image { Image(uiImage: image).resizable().scaledToFit() }
                        else { Image(systemName: "cat.fill").resizable().scaledToFit().foregroundStyle(Color.brown).padding(10) }
                    }
                    .frame(width: 58, height: 60)
                    VStack(alignment: .leading, spacing: 3) {
                        stat("Tokluk", (pet?.fullness ?? 50) / 100, .burg)
                        stat("Mutluluk", (pet?.happiness ?? 50) / 100, .leaf)
                    }
                }
                Spacer(minLength: 0)
                HStack {
                    Spacer(minLength: 4)
                    Button(intent: FeedPetIntent()) { Text("Mama ver").font(.pop(10, .bold)).foregroundStyle(.white).padding(.horizontal, 9).frame(height: 26).background(Color.burg, in: Capsule()) }
                        .buttonStyle(.plain)
                }
            }
        }
    }
    func stat(_ t: String, _ v: Double, _ c: Color) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(t).font(.pop(9, .bold)).foregroundStyle(Color.darkLeaf)
            Bar(value: v, color: c, height: 6)
        }
    }
}

private struct FilmCell: View {
    let film: Film?; let poster: UIImage?
    var body: some View {
        Cell(bg: .burg) {
            VStack(alignment: .leading, spacing: 6) {
                SectionLabel(text: "Günün filmi", color: .pinkSoft)
                if let film {
                    HStack(alignment: .top, spacing: 9) {
                        Group {
                            if let poster { Image(uiImage: poster).resizable().scaledToFill() }
                            else { Color.ink.overlay(alignment: .bottomLeading) { Text(film.displayTitle.uppercased()).font(.pop(8, .heavy)).foregroundStyle(Color.paper).padding(4) } }
                        }
                        .frame(width: 40, height: 60).clipShape(RoundedRectangle(cornerRadius: 4))
                        .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.paper, lineWidth: 2))
                        VStack(alignment: .leading, spacing: 2) {
                            Text(film.displayTitle).font(.pop(12, .heavy)).lineLimit(2).minimumScaleFactor(0.75)
                            Text([film.year.map(String.init), film.runtime.map { "\($0) dk" }].compactMap { $0 }.joined(separator: " · "))
                                .font(.pop(10)).foregroundStyle(Color.pinkSoft)
                            if let r = film.reasons?.first { Text(r).font(.pop(10)).lineLimit(2).padding(.top, 3) }
                        }
                        .foregroundStyle(.white)
                    }
                } else {
                    Text("Havuz boş").font(.pop(12, .bold)).foregroundStyle(.white)
                }
                Spacer(minLength: 0)
            }
        }
        .widgetURL(URL(string: "yasya://film"))
    }
}

private struct PhotoRow: View {
    let s: Summary; let mine: UIImage?; let theirs: UIImage?
    var body: some View {
        Link(destination: URL(string: "yasya://foto")!) {
            HStack(spacing: 8) {
                HStack(spacing: 4) {
                    polaroid(mine, s.photos?.of(s.me), s.name(s.me), Color.of(s.me), -4)
                    polaroid(theirs, s.photos?.of(s.partner), s.name(s.partner), Color.of(s.partner), 3)
                }
                VStack(alignment: .leading, spacing: 2) {
                    SectionLabel(text: "Günün fotoğrafı", color: .brown)
                    Text(status).font(.pop(12, .bold)).foregroundStyle(Color.ink).lineLimit(2).minimumScaleFactor(0.8)
                }
                Spacer(minLength: 2)
                Image(systemName: "camera.fill").font(.system(size: 16)).foregroundStyle(.white).frame(width: 40, height: 40).background(Color.burg, in: Circle())
            }
            .padding(.horizontal, 10).frame(height: 70).frame(maxWidth: .infinity)
            .background(Color.kraft, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
    }
    var status: String {
        let me = s.photos?.of(s.me) != nil, them = s.photos?.of(s.partner) != nil, p = s.name(s.partner)
        switch (me, them) {
        case (true, true): return "Bugünün kolajı tamam"
        case (false, true): return "\(p) attı, sıra sende"
        case (true, false): return "Seninki hazır, \(p) bekleniyor"
        default: return "Bugün henüz fotoğraf yok"
        }
    }
    func polaroid(_ img: UIImage?, _ shot: DayPhotos.Shot?, _ name: String, _ c: Color, _ rot: Double) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Group {
                if let img { Image(uiImage: img).resizable().scaledToFill() }
                else if shot?.locked == true { Color(hex: 0xF1E7D6).overlay(Image(systemName: "lock.fill").font(.system(size: 13)).foregroundStyle(Color.mute)) }
                else { Color.paper.overlay(Image(systemName: "camera").font(.system(size: 13)).foregroundStyle(Color(hex: 0xB3A899))) }
            }
            .frame(width: 46, height: 40).clipped()
            Text(name.uppercased(with: Locale(identifier: "tr_TR"))).font(.pop(8, .heavy)).foregroundStyle(c).frame(height: 13)
        }
        .padding([.horizontal, .top], 4).background(.white).rotationEffect(.degrees(rot))
    }
}

/// Büyük widget'ın üstü: karşı tarafın son haberi + tek dokunuşla haber ver düğmeleri
private struct StatusRow: View {
    let s: Summary; let fallback: String
    var body: some View {
        HStack(spacing: 6) {
            Link(destination: URL(string: "yasya://ana")!) {
                VStack(alignment: .leading, spacing: 0) {
                    if let st = s.status?.partner, st.fresh == true {
                        HStack(spacing: 4) {
                            Image(systemName: st.symbol).font(.system(size: 11, weight: .bold)).foregroundStyle(Color.burg)
                            Text(st.headline(s.name(s.partner))).font(.pop(12, .heavy)).foregroundStyle(Color.ink).lineLimit(1)
                        }
                        Text(st.detail).font(.pop(10, .semibold)).foregroundStyle(Color.mute).lineLimit(1)
                    } else {
                        Text(fallback).font(.pop(12, .heavy)).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            HStack(spacing: 3) {
                ForEach(StatusKind.allCases.filter { $0 != .diger }) { k in
                    Button(intent: StatusIntent(kind: k)) {
                        Image(systemName: k.symbol).font(.system(size: 11, weight: .semibold)).foregroundStyle(Color.ink).frame(width: 25, height: 25)
                            .background(mine(k) ? Color(hex: 0xF4DDE3) : Color.kraft, in: Circle())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .frame(height: 30).padding(.horizontal, 2)
    }
    func mine(_ k: StatusKind) -> Bool { s.status?.me?.kind == k.rawValue && s.status?.me?.fresh == true }
}

// MARK: - Orta widget: Haber ver

struct HaberWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            HStack(spacing: 10) {
                VStack(alignment: .leading, spacing: 2) {
                    SectionLabel(text: "\(s.name(s.partner)) şu an", color: .burg)
                    if let st = s.status?.partner, st.fresh == true {
                        Image(systemName: st.symbol).font(.system(size: 16, weight: .semibold)).foregroundStyle(Color.burg).padding(.top, 2)
                        Text(st.short)
                            .font(.pop(13, .heavy)).foregroundStyle(Color.ink).lineLimit(3).minimumScaleFactor(0.8)
                        Text(st.detail).font(.pop(10)).foregroundStyle(Color.mute)
                    } else {
                        Text("Henüz haber yok").font(.pop(13, .bold)).foregroundStyle(Color.mute)
                    }
                    Spacer(minLength: 0)
                }
                .padding(10).frame(width: 112, alignment: .topLeading).frame(maxHeight: .infinity)
                .background(Color.paper, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 5), count: 4), spacing: 5) {
                    ForEach(StatusKind.allCases) { k in
                        if k == .diger {
                            Link(destination: URL(string: "yasya://ana")!) { tile(k) }
                        } else {
                            Button(intent: StatusIntent(kind: k)) { tile(k) }.buttonStyle(.plain)
                        }
                    }
                    Button(intent: PokeIntent(kind: .durt)) {
                        Text("Dürt").font(.pop(10, .bold)).foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 52).background(Color.burg, in: RoundedRectangle(cornerRadius: 12))
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(12)
        } else {
            Text("Uygulamayı açıp eşleştir").font(.pop(13, .medium)).foregroundStyle(Color.mute)
        }
    }
    func tile(_ k: StatusKind) -> some View {
        VStack(spacing: 1) {
            Image(systemName: k.symbol).font(.system(size: 15, weight: .semibold))
            Text(k.title).font(.pop(8.5, .bold)).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
        }
        .foregroundStyle(Color.ink).frame(maxWidth: .infinity).frame(height: 52).background(.white, in: RoundedRectangle(cornerRadius: 12))
    }
}

struct YasyaHaberWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaHaber", provider: YasyaProvider()) { e in
            HaberWidgetView(e: e).containerBackground(Color.kraft, for: .widget)
        }
        .configurationDisplayName("Haber ver")
        .description("Tek dokunuşla ne yaptığını söyle, onunkini gör.")
        .supportedFamilies([.systemMedium])
        .contentMarginsDisabled()
    }
}

// MARK: - Küçük widget: gün sayacı + Mısır

struct SmallWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("\(Config.daysTogether(e.date))").font(.pop(46, .heavy)).foregroundStyle(.white).minimumScaleFactor(0.6)
            Text("gündür sevgiliyiz").font(.pop(12, .bold)).foregroundStyle(.white)
            Spacer(minLength: 0)
            Text("21.10.2026'dan beri").font(.pop(10)).foregroundStyle(Color(hex: 0xF2DDE2))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

// MARK: - Tanımlar

struct YasyaBigWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaBig", provider: YasyaProvider()) { e in
            BigWidgetView(e: e).containerBackground(Color.paper, for: .widget)
        }
        .configurationDisplayName("Yasya")
        .description("Adım, yemek, yavrumuz ve günün filmi bir arada.")
        .supportedFamilies([.systemLarge])
        .contentMarginsDisabled()
    }
}

struct YasyaCounterWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaCounter", provider: YasyaProvider()) { e in
            SmallWidgetView(e: e).containerBackground(Color.burg, for: .widget)
        }
        .configurationDisplayName("Gün sayacı")
        .description("21 Ekim'den beri kaç gün oldu.")
        .supportedFamilies([.systemSmall])
    }
}

@main
struct YasyaWidgetBundle: WidgetBundle {
    var body: some Widget {
        YasyaBigWidget()
        YasyaHaberWidget()
        YasyaCounterWidget()
        YasyaPokeSmallWidget()
        YasyaPokesWidget()
        YasyaTonightWidget()
        YasyaRaceWidget()
        YasyaCrossoverWidget()
        MoreYasyaWidgets().body
    }
}

struct MoreYasyaWidgets: WidgetBundle {
    var body: some Widget {
        YasyaFoodWidget()
        YasyaStepsWidget()
        YasyaPetWidget()
        YasyaStatusWidget()
        YasyaTicketWidget()
        YasyaAyDonumuWidget()
        YasyaTanismaWidget()
    }
}

// MARK: - Önizleme verisi

extension Summary {
    static let sample = Summary(
        me: "yasin", partner: "asya",
        cats: ["asya": CatInfo(name: "Asya"), "yasin": CatInfo(name: "Yasin")],
        location: LocationInfo(distance: .init(km: 39, together: false, hidden: false)),
        steps: StepsInfo(today: ["asya": 6400, "yasin": 10250], leader: "yasin"),
        food: FoodInfo(today: ["asya": [.init(kind: "siparis", n: 1), .init(kind: "ev", n: 2)], "yasin": [.init(kind: "ev", n: 2)]]),
        pet: PetInfo(name: "Rıfkıcan", hunger: 25, happiness: 70, energy: 55, mood: "Acıktı", scene: "ac"),
        films: FilmsInfo(today: Film(slug: "arlington-road", title: "Arlington Road", year: 1999, runtime: 117, reasons: ["Asya'nın watchlist'inde"]))
    )
}
