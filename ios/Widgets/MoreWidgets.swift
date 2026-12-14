import WidgetKit
import SwiftUI
import AppIntents

// Tasarımdaki "Ana ekranda Yasya" setinin geri kalanı. Hepsi aynı veriyi (YasyaProvider) kullanır.

private func catImg(_ e: YasyaEntry, _ key: String, _ h: CGFloat) -> some View {
    Group {
        if let i = e.img(key) { Image(uiImage: i).resizable().scaledToFit() }
        else { Image(systemName: "cat.fill").resizable().scaledToFit().foregroundStyle(Color.brown).padding(h * 0.2) }
    }
    .frame(height: h)
}
private func poster(_ img: UIImage?, _ title: String, w: CGFloat, h: CGFloat, bg: Color = Color(hex: 0x4F8C7A)) -> some View {
    Group {
        if let img { Image(uiImage: img).resizable().scaledToFill() }
        else { bg.overlay(alignment: .bottomLeading) { Text(title).font(.pop(9, .heavy)).foregroundStyle(.white).padding(5) } }
    }
    .frame(width: w, height: h).clipShape(RoundedRectangle(cornerRadius: 3))
}
private func notPaired() -> some View {
    Text("Yasya'yı açıp eşleştir").font(.pop(12, .medium)).foregroundStyle(Color.mute).multilineTextAlignment(.center)
}
// MARK: 1 · "Asya seni özledi" + Geri dürt (küçük)

struct PokeSmallView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            let last = s.poke?.lastIn, recent = (last?.minutesAgo ?? 9999) < 720
            VStack(spacing: 4) {
                catImg(e, "\(s.partner)-film", 62)
                Text(recent ? (last?.text ?? "") : "\(s.dative(s.partner)) bir şey gönder")
                    .font(.pop(12, .bold)).foregroundStyle(Color.ink).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
                Button(intent: PokeIntent(kind: recent && last?.kind == "ozledim" ? .ozledim : .durt)) {
                    Text(recent ? "Geri dürt" : "Dürt").font(.pop(11, .bold)).foregroundStyle(.white)
                        .padding(.horizontal, 16).frame(height: 28).background(Color.leaf, in: Capsule())
                }
                .buttonStyle(.plain)
            }
        } else { notPaired() }
    }
}
struct YasyaPokeSmallWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaPokeSmall", provider: YasyaProvider()) { e in PokeSmallView(e: e).containerBackground(.white, for: .widget) }
            .configurationDisplayName("Geri dürt").description("Son dürtmeyi gör, tek dokunuşla cevap ver.").supportedFamilies([.systemSmall])
    }
}

// MARK: 2 · Dürtme düğmeleri (orta)

struct PokesView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text(s.partner == "asya" ? "Asya'ya gönder" : "Yasin'e gönder").font(.pop(12, .bold)).foregroundStyle(Color.ink)
                    Spacer()
                    if let t = s.poke?.lastIn?.text, (s.poke?.lastIn?.minutesAgo ?? 9999) < 720 { Text(t).font(.pop(10, .bold)).foregroundStyle(Color.burg).lineLimit(1) }
                }
                let rot: [Double] = [-2, 1.5, -1, 1.5, -1.5, 2]
                Grid(horizontalSpacing: 8, verticalSpacing: 8) {
                    ForEach(0..<2, id: \.self) { r in
                        GridRow {
                            ForEach(0..<3, id: \.self) { c in
                                let k = PokeKind.allCases[r * 3 + c]
                                Button(intent: PokeIntent(kind: k)) {
                                    Text(k.title).font(.pop(12, .bold)).foregroundStyle(k == .durt ? .white : Color.ink)
                                        .frame(maxWidth: .infinity).frame(height: 38)
                                        .background(k == .durt ? Color.leaf : .white, in: Capsule())
                                        .overlay(Capsule().stroke(Color.ink, lineWidth: k == .durt ? 0 : 1.5))
                                        .rotationEffect(.degrees(rot[r * 3 + c]))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
            }
        } else { notPaired() }
    }
}
struct YasyaPokesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaPokes", provider: YasyaProvider()) { e in PokesView(e: e).containerBackground(Color.paper, for: .widget) }
            .configurationDisplayName("Dürt, öp, sarıl").description("Altı düğme, uygulamayı açmadan gider.").supportedFamilies([.systemMedium])
    }
}

// MARK: 3 · Bu akşam ne izlesek (orta, sinema tabelası)

struct TonightView: View {
    let e: YasyaEntry
    var body: some View {
        if let f = e.summary?.films?.tonight {
            VStack(spacing: 6) {
                HStack(spacing: 0) { ForEach(0..<16, id: \.self) { _ in Circle().fill(Color(hex: 0xF2C94C)).frame(width: 6, height: 6).frame(maxWidth: .infinity) } }
                HStack(spacing: 12) {
                    poster(e.img("tonight"), f.displayTitle, w: 52, h: 76)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Bu akşam").font(.pop(10)).foregroundStyle(Color(hex: 0xCDBFAE))
                        Text((f.name ?? f.displayTitle).withoutYear).font(.pop(18, .heavy)).foregroundStyle(.white).lineLimit(2).minimumScaleFactor(0.7)
                        Text([f.runtime.map { "\($0) dk" }, f.reasons?.first].compactMap { $0 }.joined(separator: " · "))
                            .font(.pop(10)).foregroundStyle(Color(hex: 0xCDBFAE)).lineLimit(1)
                        Button(intent: RefreshIntent()) {
                            Text("Başka öner").font(.pop(10, .bold)).foregroundStyle(.white).padding(.horizontal, 10).frame(height: 24)
                                .overlay(Capsule().stroke(.white, lineWidth: 1.5))
                        }
                        .buttonStyle(.plain).padding(.top, 4)
                    }
                    Spacer(minLength: 0)
                }
                HStack(spacing: 0) { ForEach(0..<16, id: \.self) { _ in Circle().fill(Color(hex: 0xF2C94C)).frame(width: 6, height: 6).frame(maxWidth: .infinity) } }
            }
            .padding(.horizontal, 12).padding(.vertical, 10)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(Color.brown, lineWidth: 5))
            .widgetURL(URL(string: "yasya://film"))
        } else { notPaired() }
    }
}
struct YasyaTonightWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaTonight", provider: YasyaProvider()) { e in TonightView(e: e).containerBackground(Color.ink, for: .widget) }
            .configurationDisplayName("Bu akşam ne izlesek?").description("İkinizin listesinden bir film önerisi.")
            .supportedFamilies([.systemMedium]).contentMarginsDisabled()
    }
}

// MARK: 4 · 2026 film yarışı (orta)

struct RaceView: View {
    let e: YasyaEntry
    var body: some View {
        if let r = e.summary?.films?.race {
            HStack {
                catImg(e, "asya-film", 96)
                Spacer(minLength: 0)
                VStack(spacing: 2) {
                    Text("2026 film yarışı").font(.pop(11, .bold)).foregroundStyle(Color.darkLeaf)
                    Text("\(r.asya.films)–\(r.yasin.films)").font(.pop(34, .heavy)).foregroundStyle(Color.burg).minimumScaleFactor(0.6).lineLimit(1)
                    Text("\((r.asya.label ?? "").lowercased()) · \((r.yasin.label ?? "").lowercased())").font(.pop(10)).foregroundStyle(Color.mute)
                }
                Spacer(minLength: 0)
                catImg(e, "yasin-film", 96)
            }
            .widgetURL(URL(string: "yasya://film"))
        } else { notPaired() }
    }
}
struct YasyaRaceWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaRace", provider: YasyaProvider()) { e in RaceView(e: e).containerBackground(Color.sage, for: .widget) }
            .configurationDisplayName("Film yarışı").description("2026'da kim kaç film izledi, kimin kedisi daha tombul.").supportedFamilies([.systemMedium])
    }
}

// MARK: 5 · "Senin listende, Asya izlemiş" (orta, film şeridi)

struct CrossoverView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            let list = Array((s.films?.crossover ?? []).prefix(4))
            VStack(alignment: .leading, spacing: 5) {
                holes
                Text("Senin listende, \(s.name(s.partner)) izlemiş").font(.pop(10, .bold)).foregroundStyle(.white).padding(.horizontal, 10)
                HStack(spacing: 5) {
                    ForEach(Array(list.enumerated()), id: \.offset) { i, c in
                        poster(e.img("cross\(i)"), c.name.withoutYear, w: 64, h: 74, bg: [Color(hex: 0xF2C230), Color(hex: 0x2F4A7A), Color.burg, Color(hex: 0x5E5E5E)][i % 4])
                            .frame(maxWidth: .infinity)
                    }
                    if list.isEmpty { Text("Liste boş").font(.pop(11)).foregroundStyle(Color(hex: 0xCDBFAE)) }
                }
                .padding(.horizontal, 10)
                holes
            }
            .padding(.vertical, 6)
        } else { notPaired() }
    }
    var holes: some View {
        HStack(spacing: 0) { ForEach(0..<16, id: \.self) { _ in RoundedRectangle(cornerRadius: 2).fill(Color.paper).frame(width: 10, height: 6).frame(maxWidth: .infinity) } }
    }
}
struct YasyaCrossoverWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaCrossover", provider: YasyaProvider()) { e in CrossoverView(e: e).containerBackground(Color.ink, for: .widget) }
            .configurationDisplayName("O izlemiş").description("Senin watchlist'inde olup onun izlediği filmler.")
            .supportedFamilies([.systemMedium]).contentMarginsDisabled()
    }
}

// MARK: 6 · Ne yedin? (orta, tabaklar)

struct FoodWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            HStack(spacing: 8) {
                VStack(spacing: 2) {
                    catImg(e, "\(s.me)-food", 58)
                    Text("Ne yedin?").font(.pop(11, .bold)).foregroundStyle(Color.ink)
                }
                .frame(width: 70)
                Grid(horizontalSpacing: 6, verticalSpacing: 6) {
                    ForEach(0..<2, id: \.self) { r in
                        GridRow {
                            ForEach(0..<3, id: \.self) { c in
                                let k = FoodKind.allCases[r * 3 + c]
                                Button(intent: LogFoodIntent(kind: k)) {
                                    Text(k == .atistirmalik ? "Atıştır" : (k == .disarida ? "Dışarıda" : k.title.components(separatedBy: " ").first ?? k.title))
                                        .font(.pop(9.5, .bold)).foregroundStyle(Color.ink).lineLimit(1).minimumScaleFactor(0.7)
                                        .frame(width: 58, height: 58)
                                        .background(Circle().fill(.white))
                                        .overlay(Circle().stroke(k == .siparis ? Color.leaf : Color.kraft, lineWidth: 4.5))
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                }
            }
        } else { notPaired() }
    }
}
struct YasyaFoodWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaFood", provider: YasyaProvider()) { e in FoodWidgetView(e: e).containerBackground(Color.paper, for: .widget) }
            .configurationDisplayName("Ne yedin?").description("Tek dokunuşla yemek kaydet, kedin lokmayı alsın.").supportedFamilies([.systemMedium])
    }
}

// MARK: 7 · Adım yarışı (küçük, sayaçlar)

struct StepsWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            VStack(alignment: .leading, spacing: 4) {
                Text("Adım yarışı").font(.pop(10, .bold)).foregroundStyle(.white)
                ForEach(["yasin", "asya"], id: \.self) { u in
                    Text("\(s.name(u)) · \((s.cats?[u]?.weights?["steps"]?.label ?? "").lowercased())")
                        .font(.pop(9, .bold)).foregroundStyle(u == "asya" ? Color(hex: 0xE39AAE) : Color(hex: 0xE8A75A)).lineLimit(1)
                    digits(s.steps?.today?[u] ?? 0)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .widgetURL(URL(string: "yasya://adim"))
        } else { notPaired() }
    }
    func digits(_ n: Int) -> some View {
        HStack(spacing: 2) {
            ForEach(Array(n.tr.enumerated()), id: \.offset) { _, ch in
                if ch == "." { Text(".").font(.pop(12, .heavy)).foregroundStyle(.white).frame(width: 4) }
                else { Text(String(ch)).font(.pop(13, .heavy)).foregroundStyle(.white).frame(width: 16, height: 22).background(Color(hex: 0x3D312B), in: RoundedRectangle(cornerRadius: 3)) }
            }
        }
    }
}
struct YasyaStepsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaSteps", provider: YasyaProvider()) { e in StepsWidgetView(e: e).containerBackground(Color.ink, for: .widget) }
            .configurationDisplayName("Adım yarışı").description("Bugün kim kaç adım attı.").supportedFamilies([.systemSmall])
    }
}

// MARK: 8 · Mısır (küçük, tamagotchi)

struct PetWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        let p = e.summary?.pet
        ZStack {
            Ellipse().fill(Color.burg).frame(width: 130, height: 150)
            VStack(spacing: 6) {
                ZStack {
                    RoundedRectangle(cornerRadius: 6).fill(Color(hex: 0xC9D8B0)).frame(width: 78, height: 66)
                    catImg(e, "pet", 56)
                }
                .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color(hex: 0x5E1A2E), lineWidth: 4))
                Text(p?.isHungry == true ? "\(p?.name ?? "Rıfkıcan") acıktı" : (p?.mood ?? "Rıfkıcan")).font(.pop(10, .bold)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.7)
                HStack(spacing: 12) {
                    ForEach(["feed", "play", "pet"], id: \.self) { a in
                        Button(intent: PetActionIntent(action: a)) { Circle().fill(Color.paper).frame(width: 15, height: 15) }.buttonStyle(.plain)
                    }
                }
            }
        }
        .widgetURL(URL(string: "yasya://misir"))
    }
}
struct YasyaPetWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaPet", provider: YasyaProvider()) { e in PetWidgetView(e: e).containerBackground(Color.paper, for: .widget) }
            .configurationDisplayName("Yavrumuz").description("Ortak yavrunuz. Düğmeler: mama, oyun, sevgi.").supportedFamilies([.systemSmall])
    }
}

// MARK: 9 · Onun durumu (küçük, gece mavisi)

struct StatusWidgetView: View {
    let e: YasyaEntry
    var body: some View {
        if let s = e.summary {
            let st = s.status?.partner
            VStack(spacing: 2) {
                catImg(e, "\(s.partner)-film", 72)
                if let st, st.fresh == true {
                    Text(st.headline(s.name(s.partner))).font(.pop(12, .bold)).foregroundStyle(.white).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.75)
                    Text(st.detail).font(.pop(9)).foregroundStyle(Color(hex: 0xC9CEE0)).lineLimit(1)
                } else {
                    Text("\(s.name(s.partner)) sessiz").font(.pop(12, .bold)).foregroundStyle(.white)
                    Text("henüz haber yok").font(.pop(9)).foregroundStyle(Color(hex: 0xC9CEE0))
                }
            }
            .widgetURL(URL(string: "yasya://ana"))
        } else { notPaired() }
    }
}
struct YasyaStatusWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaStatus", provider: YasyaProvider()) { e in StatusWidgetView(e: e).containerBackground(Color(hex: 0x2A2E40), for: .widget) }
            .configurationDisplayName("O şu an").description("Uyuyor mu, okulda mı, film mi izliyor.").supportedFamilies([.systemSmall])
    }
}

// MARK: 10 · Son film gecesi (küçük, bilet)

struct TicketView: View {
    let e: YasyaEntry
    var body: some View {
        if let n = e.summary?.films?.lastNight {
            VStack(alignment: .leading, spacing: 2) {
                Text("Son film gecesi").font(.pop(9, .bold)).foregroundStyle(Color.burg)
                Text(n.name.withoutYear).font(.pop(16, .heavy)).foregroundStyle(Color.ink).lineLimit(2).minimumScaleFactor(0.7)
                Text(dateText(n.watched_date)).font(.pop(10)).foregroundStyle(Color.mute)
                Spacer(minLength: 0)
                WLine().stroke(Color.burg, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])).frame(height: 2)
                HStack {
                    Text("Asya ★\(wfmt(n.asya))").font(.pop(10, .bold))
                    Spacer()
                    Text("Yasin ★\(wfmt(n.yasin))").font(.pop(10, .bold))
                }
                .foregroundStyle(Color.burg).padding(.top, 4)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .widgetURL(URL(string: "yasya://film"))
        } else { Text("Henüz birlikte film yok").font(.pop(12, .bold)).foregroundStyle(Color.burg) }
    }
    func dateText(_ s: String?) -> String {
        guard let s, let d = ISO8601DateFormatter.dayOnly.date(from: s) else { return "" }
        return d.formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "tr_TR")))
    }
}
struct YasyaTicketWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaTicket", provider: YasyaProvider()) { e in TicketView(e: e).containerBackground(Color(hex: 0xF2DDE2), for: .widget) }
            .configurationDisplayName("Son film gecesi").description("Aynı gün izlediğiniz son film ve puanlarınız.").supportedFamilies([.systemSmall])
    }
}

// MARK: 11–12 · Özel gün pulları (küçük)

struct StampView: View {
    let title: String; let days: Int; let sub: String; let color: Color
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title).font(.pop(10, .bold))
            Text(days == 0 ? "Bugün!" : "\(days) gün").font(.pop(24, .heavy)).minimumScaleFactor(0.7)
            Text(sub).font(.pop(10, .semibold))
        }
        .foregroundStyle(.white).padding(10)
        .frame(width: 128, alignment: .leading)
        .background(color)
        .overlay(RoundedRectangle(cornerRadius: 2).strokeBorder(Color.white.opacity(0.9), style: StrokeStyle(lineWidth: 2, dash: [5, 3])).padding(4))
        .rotationEffect(.degrees(-4))
    }
}
func daysUntil(month: Int, day: Int, from now: Date = .now) -> (Int, Date) {
    let cal = Config.istanbul, today = cal.startOfDay(for: now)
    var c = cal.dateComponents([.year], from: today); c.month = month; c.day = day
    var d = cal.date(from: c)!
    if d < today { c.year! += 1; d = cal.date(from: c)! }
    return (cal.dateComponents([.day], from: today, to: d).day ?? 0, d)
}
struct YasyaAyDonumuWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaAyDonumu", provider: YasyaProvider()) { e in
            let cal = Config.istanbul, today = cal.startOfDay(for: e.date)
            let thisMonth = cal.dateComponents([.year, .month], from: today)
            let target: Date = {
                var c = thisMonth; c.day = 21
                let d = cal.date(from: c)!
                return d >= today ? d : cal.date(byAdding: .month, value: 1, to: d)!
            }()
            let n = cal.dateComponents([.day], from: today, to: target).day ?? 0
            let month = (cal.dateComponents([.month], from: Config.together, to: target).month ?? 0)
            StampView(title: "\(month). ay dönümüne", days: n, sub: target.formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "tr_TR"))), color: .burg)
                .containerBackground(Color.paper, for: .widget)
        }
        .configurationDisplayName("Ay dönümü").description("Bir sonraki 21'ine kaç gün kaldı.").supportedFamilies([.systemSmall])
    }
}
struct YasyaTanismaWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "YasyaTanisma", provider: YasyaProvider()) { e in
            let (n, d) = daysUntil(month: 8, day: 1, from: e.date)
            StampView(title: "Tanıştığımız güne", days: n, sub: d.formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "tr_TR"))), color: .leaf)
                .containerBackground(Color.paper, for: .widget)
        }
        .configurationDisplayName("Tanışma yıl dönümü").description("1 Ağustos'a kaç gün kaldı.").supportedFamilies([.systemSmall])
    }
}

extension ISO8601DateFormatter {
    static let dayOnly: ISO8601DateFormatter = { let f = ISO8601DateFormatter(); f.formatOptions = [.withFullDate]; return f }()
}
extension Summary {
    func dative(_ u: String) -> String { u == "asya" ? "Asya'ya" : "Yasin'e" }
}

private func wfmt(_ v: Double?) -> String { v.map { String(format: $0.truncatingRemainder(dividingBy: 1) == 0 ? "%.0f" : "%.1f", $0).replacingOccurrences(of: ".", with: ",") } ?? "–" }
private struct WLine: Shape { func path(in r: CGRect) -> Path { Path { p in p.move(to: CGPoint(x: 0, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)) } } }
