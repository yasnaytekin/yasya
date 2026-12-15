import SwiftUI

// MARK: - Yemek: tabaklar + "Yasya lokantası" adisyonu

struct FoodView: View {
    @EnvironmentObject var m: AppModel
    @State private var stats: FoodStats?
    @State private var flash: FoodKind?
    @State private var together = false
    @State private var logs: [FoodLog] = []
    @State private var asking: FoodKind?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text("Ne yedin?").font(.pop(28, .heavy)).tracking(-0.8)
                        Text("Her porsiyon kediye bir lokma").font(.pop(13)).foregroundStyle(Color.mute)
                    }
                    Spacer()
                    HStack(spacing: -14) { CatImage(key: "asya-food", height: 77); CatImage(key: "yasin-food", height: 77) }
                }
                .padding(.top, 14)

                Button { together.toggle() } label: {
                    HStack(spacing: 8) {
                        Image(systemName: together ? "checkmark.circle.fill" : "person.2").font(.system(size: 15, weight: .semibold))
                        VStack(alignment: .leading, spacing: 0) {
                            Text("Birlikte yiyoruz").font(.pop(13, .bold))
                            Text(together ? "\(m.name(m.partner))'a da aynı porsiyon yazılacak" : "Açarsan ikinize birden yazılır").font(.pop(11))
                                .foregroundStyle(together ? .white.opacity(0.85) : Color.mute)
                        }
                        Spacer()
                    }
                    .foregroundStyle(together ? .white : Color.ink)
                    .padding(.horizontal, 14).frame(height: 52)
                    .background(together ? Color.leaf : .white, in: RoundedRectangle(cornerRadius: 16))
                    .overlay(RoundedRectangle(cornerRadius: 16).stroke(together ? .clear : Color.kraft, lineWidth: 2))
                }
                .buttonStyle(.plain).padding(.top, 12)

                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 3), spacing: 12) {
                    ForEach(FoodKind.allCases) { k in plate(k) }
                }
                .padding(.top, 12)

                receipt.padding(.top, 22).padding(.horizontal, 6)
                history.padding(.top, 26)
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .background(Color.paper.ignoresSafeArea())
        .task { await load() }
        .refreshable { await load() }
        .sheet(item: $asking) { k in
            FoodAskSheet(kind: k, together: together) { item, price, place in
                let t = together
                m.run(done: "\(item.isEmpty ? k.title : item) kaydedildi" + (t ? " (ikinize)" : "")) {
                    try await API.shared.logFood(k, place: place, together: t, item: item, amount: price); await load()
                }
                together = false
            }
            .presentationDetents([.height(430)])
        }
    }

    func plate(_ k: FoodKind) -> some View {
        let hot = flash == k || (k == .siparis && flash == nil)
        return Button {
            flash = k
            Sound.tap()
            asking = k
        } label: {
            VStack(spacing: 0) {
                Text(k.title).font(.pop(k.title.count > 9 ? 12 : 13, .bold)).lineLimit(1).minimumScaleFactor(0.8)
                Text("\(k.lokma) lokma").font(.pop(10, .semibold)).foregroundStyle(Color.mute)
            }
            .foregroundStyle(Color.ink)
            .frame(width: 100, height: 100)
            .background(Circle().fill(.white))
            .overlay(Circle().stroke(hot ? Color.leaf : Color.kraft, lineWidth: 7))
            .overlay(Circle().inset(by: 4.5).stroke(hot ? Color(hex: 0xDCE8D6) : Color(hex: 0xF3ECDF), lineWidth: 2))
        }
        .buttonStyle(.plain)
    }

    var receipt: some View {
        let a = stats?.per["asya"], y = stats?.per["yasin"]
        let total = (a?.score ?? 0) + (y?.score ?? 0)
        return VStack(spacing: 0) {
            Text("Yasya lokantası").font(.pop(16, .heavy))
            Text("Adisyon · \(rangeText)").font(.pop(11)).foregroundStyle(Color.mute)
            dash.padding(.top, 10).padding(.bottom, 6)
            row("Asya", "\(fmt(a?.score)) lokma")
            row("Yasin", "\(fmt(y?.score)) lokma")
            row("Sipariş", "\(a?.byKind["siparis"] ?? 0) · \(y?.byKind["siparis"] ?? 0)")
            row("Harcama", "\((a?.spent ?? 0).tr) · \((y?.spent ?? 0).tr) ₺")
            row("Birlikte yenen", "\(stats?.togetherMeals ?? 0) öğün")
            Text("Birlikte: ikiniz yarım saat içinde yemek girerseniz ya da \"Birlikte yiyoruz\" açıkken girerseniz sayılır.")
                .font(.pop(10)).foregroundStyle(Color.mute).frame(maxWidth: .infinity, alignment: .leading).padding(.top, 2)
            dash.padding(.vertical, 6)
            HStack { Text("Toplam").font(.pop(14, .heavy)); Spacer(); Text("\(fmt(total)) lokma").font(.pop(14, .heavy)) }
        }
        .foregroundStyle(Color.ink)
        .padding(.horizontal, 18).padding(.top, 16).padding(.bottom, 18)
        .background(Zigzag().fill(.white))
        .overlay(alignment: .topTrailing) {
            if let o = stats?.obur {
                VStack(spacing: 0) {
                    Text("En obur").font(.pop(10, .bold))
                    Text(m.name(o)).font(.pop(18, .heavy))
                    Text("bu hafta").font(.pop(9, .semibold))
                }
                .foregroundStyle(Color.burg).frame(width: 76, height: 76)
                .background(Circle().fill(.white.opacity(0.85)))
                .overlay(Circle().stroke(Color.burg, lineWidth: 3))
                .rotationEffect(.degrees(-14)).offset(x: 10, y: -18)
            }
        }
    }
    var dash: some View { DashLine().stroke(Color.kraft, style: StrokeStyle(lineWidth: 2, dash: [5, 4])).frame(height: 2) }
    func row(_ a: String, _ b: String) -> some View {
        HStack(alignment: .lastTextBaseline, spacing: 6) {
            Text(a).font(.pop(13, .semibold))
            DashLine().stroke(Color(hex: 0xC9BFAE), style: StrokeStyle(lineWidth: 2, dash: [1, 3])).frame(height: 2).offset(y: -4)
            Text(b).font(.pop(13, .bold))
        }
        .frame(height: 26)
    }
    var rangeText: String {
        let cal = Config.istanbul, end = Date(), start = cal.date(byAdding: .day, value: -6, to: end)!
        let f = DateFormatter(); f.locale = Locale(identifier: "tr_TR"); f.timeZone = cal.timeZone; f.dateFormat = "d"
        let f2 = DateFormatter(); f2.locale = f.locale; f2.timeZone = cal.timeZone; f2.dateFormat = "d MMMM"
        return "\(f.string(from: start))–\(f2.string(from: end))"
    }
    func load() async {
        async let a = try? API.shared.foodStats()
        async let b = try? API.shared.foodLogs(days: 7)
        let (x, y) = await (a, b)
        stats = x ?? stats; logs = y ?? logs
    }

    // fişin altı: bu hafta kim ne girdi
    var history: some View {
        let days = Dictionary(grouping: logs, by: \.day).sorted { $0.key > $1.key }
        return VStack(alignment: .leading, spacing: 10) {
            Text("Bu hafta ne yedik").font(.pop(18, .heavy))
            if logs.isEmpty { Text("Henüz kayıt yok. Bir tabağa dokun.").font(.pop(12)).foregroundStyle(Color.mute) }
            ForEach(days, id: \.key) { entry in
                VStack(alignment: .leading, spacing: 6) {
                    Text(dayTitle(entry.key)).font(.pop(12, .bold)).foregroundStyle(Color.brown)
                    ForEach(entry.value) { r in logRow(r) }
                }
            }
        }
    }
    func logRow(_ r: FoodLog) -> some View {
        HStack(spacing: 10) {
            Text(r.time).font(.pop(12, .bold)).foregroundStyle(Color.mute).frame(width: 42, alignment: .leading)
            Circle().fill(Color.of(r.user)).frame(width: 8, height: 8)
            Text(m.name(r.user)).font(.pop(13, .bold))
            VStack(alignment: .leading, spacing: 0) {
                Text(r.item ?? r.kindTitle).font(.pop(13, r.item == nil ? .regular : .semibold)).lineLimit(1)
                if r.item != nil || r.place != nil {
                    Text([r.item != nil ? r.kindTitle : nil, r.place].compactMap { $0 }.joined(separator: " · ")).font(.pop(10)).foregroundStyle(Color.mute).lineLimit(1)
                }
            }
            if let a = r.amount, a > 0 { Text("\(Int(a.rounded())) ₺").font(.pop(12, .bold)).foregroundStyle(Color.burg) }
            if r.together {
                Text("birlikte").font(.pop(10, .bold)).foregroundStyle(Color.leaf).padding(.horizontal, 6).padding(.vertical, 1)
                    .overlay(Capsule().stroke(Color.leaf, lineWidth: 1))
            }
            Spacer(minLength: 0)
            if r.user == m.me {
                Button { m.run { try await API.shared.deleteFood(r.id); await load() } } label: {
                    Image(systemName: "xmark").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.mute).frame(width: 26, height: 26)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 12).frame(minHeight: 44)
        .background(.white, in: RoundedRectangle(cornerRadius: 12))
    }
    func dayTitle(_ d: String) -> String {
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.timeZone = Config.istanbul.timeZone
        guard let date = f.date(from: d) else { return d }
        if Config.istanbul.isDateInToday(date) { return "Bugün" }
        if Config.istanbul.isDateInYesterday(date) { return "Dün" }
        return date.formatted(.dateTime.weekday(.wide).day().month(.wide).locale(Locale(identifier: "tr_TR")))
    }
}

struct DashLine: Shape { func path(in r: CGRect) -> Path { Path { p in p.move(to: CGPoint(x: 0, y: r.midY)); p.addLine(to: CGPoint(x: r.maxX, y: r.midY)) } } }

/// Fiş: alt kenarı tırtıklı beyaz kâğıt
struct Zigzag: Shape {
    func path(in r: CGRect) -> Path {
        Path { p in
            p.move(to: .zero); p.addLine(to: CGPoint(x: r.maxX, y: 0)); p.addLine(to: CGPoint(x: r.maxX, y: r.maxY))
            var x = r.maxX; var down = false
            while x > 0 { x -= 6; down.toggle(); p.addLine(to: CGPoint(x: max(0, x), y: r.maxY + (down ? 8 : 0))) }
            p.closeSubpath()
        }
    }
}

// MARK: - Adım yarışı: pist, sayaçlar, son 7 gün

struct StepsView: View {
    @EnvironmentObject var m: AppModel
    @State private var stats: StepsStats?
    let goal = 10000.0

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                VStack(alignment: .leading, spacing: 0) {
                    Text("Adım yarışı").font(.pop(28, .heavy)).tracking(-0.8)
                    Text("Bitiş çizgisi 10.000 adım · yürüdükçe kedi incelir").font(.pop(13)).foregroundStyle(Color.mute)
                }
                .padding(.top, 14)
                track
                HStack(spacing: 8) { counter("yasin"); counter("asya") }
                week
            }
            .padding(.horizontal, 16).padding(.bottom, 24)
        }
        .scrollIndicators(.hidden)
        .background(Color.paper.ignoresSafeArea())
        .task { await load() }
        .refreshable { await HealthSync.shared.sync(); await load() }
    }

    func steps(_ u: String) -> Int { u == "asya" ? (stats?.today.asya ?? m.summary?.steps?.today?["asya"] ?? 0) : (stats?.today.yasin ?? m.summary?.steps?.today?["yasin"] ?? 0) }

    var track: some View {
        GeometryReader { g in
            let w = g.size.width, h = g.size.height
            let rx = (w - 64) / 2, ry = (h - 64) / 2, c = CGPoint(x: w / 2, y: h / 2)
            ZStack {
                Color.sage
                Capsule().stroke(Color(hex: 0xC9A07A), lineWidth: 28).frame(width: w - 64, height: h - 64)
                Capsule().stroke(Color.white.opacity(0.8), style: StrokeStyle(lineWidth: 2, dash: [8, 7])).frame(width: w - 64, height: h - 64)
                Capsule().fill(Color(hex: 0xDCE6CF)).frame(width: w - 120, height: h - 120)
                // bitiş çizgisi (tepe, ortanın biraz solu)
                Checker().frame(width: 12, height: 28).position(x: c.x - 40, y: 32)
                VStack(spacing: 0) {
                    Text("Aradaki fark").font(.pop(12, .semibold)).foregroundStyle(Color.darkLeaf)
                    Text((stats?.today.gap ?? 0).tr).font(.pop(30, .heavy)).foregroundStyle(Color.ink)
                    Text("adım").font(.pop(12, .semibold)).foregroundStyle(Color.darkLeaf)
                }
                runner("asya", c: c, rx: rx, ry: ry)
                runner("yasin", c: c, rx: rx, ry: ry)
            }
        }
        .frame(height: 244)
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
    }

    func runner(_ u: String, c: CGPoint, rx: CGFloat, ry: CGFloat) -> some View {
        // bitiş çizgisinden saat yönünde ilerler
        let t = min(1, Double(steps(u)) / goal)
        let start = -Double.pi / 2 - 0.25
        let a = start + 2 * .pi * t
        let p = CGPoint(x: c.x + rx * CGFloat(Foundation.cos(a)), y: c.y + ry * CGFloat(Foundation.sin(a)))
        return CatImage(key: "\(u)-steps", height: 64)
            .frame(width: 62, height: 62).background(Circle().fill(.white)).clipShape(Circle())
            .overlay(Circle().stroke(u == "asya" ? Color.burg : Color.brown, lineWidth: 3))
            .position(p)
    }

    func counter(_ u: String) -> some View {
        let digits = Array(steps(u).tr)
        return VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(m.name(u)).font(.pop(13, .bold)).foregroundStyle(.white)
                Spacer()
                Text(stats?.weight?[u]?.label ?? "").font(.pop(11, .bold)).foregroundStyle(u == "asya" ? Color(hex: 0xE39AAE) : Color(hex: 0xE8A75A)).lineLimit(1)
            }
            HStack(spacing: 4) {
                ForEach(Array(digits.enumerated()), id: \.offset) { _, ch in
                    if ch == "." { Text(".").font(.pop(18, .heavy)).foregroundStyle(.white).frame(width: 6) }
                    else {
                        Text(String(ch)).font(.pop(20, .heavy)).foregroundStyle(.white)
                            .frame(width: 26, height: 36).background(Color(hex: 0x3D312B), in: RoundedRectangle(cornerRadius: 5))
                    }
                }
            }
        }
        .padding(12).frame(maxWidth: .infinity, alignment: .leading)
        .background(Color.ink, in: RoundedRectangle(cornerRadius: 18))
    }

    var week: some View {
        let s = stats?.series ?? []
        let mx = Double(max(1, s.map { max($0.asya, $0.yasin) }.max() ?? 1))
        let avg = { (u: String) -> Int in s.isEmpty ? 0 : s.map { u == "asya" ? $0.asya : $0.yasin }.reduce(0, +) / s.count }
        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Son 7 gün").font(.pop(13, .bold))
                Spacer()
                Text("ort. \(avg("asya").tr) · \(avg("yasin").tr)").font(.pop(11, .semibold)).foregroundStyle(Color.mute)
            }
            HStack(alignment: .bottom, spacing: 10) {
                ForEach(s, id: \.day) { d in
                    HStack(alignment: .bottom, spacing: 2) {
                        RoundedRectangle(cornerRadius: 3).fill(Color.burg).frame(height: max(4, 70 * Double(d.asya) / mx))
                        RoundedRectangle(cornerRadius: 3).fill(Color(hex: 0xA0703E)).frame(height: max(4, 70 * Double(d.yasin) / mx))
                    }
                }
            }
            .frame(height: 72, alignment: .bottom)
        }
        .padding(14).background(.white, in: RoundedRectangle(cornerRadius: 18))
    }

    func load() async { stats = try? await API.shared.stepsStats() }
}

struct Checker: View {
    var body: some View {
        VStack(spacing: 0) {
            ForEach(0..<4, id: \.self) { r in
                HStack(spacing: 0) {
                    Rectangle().fill(r % 2 == 0 ? Color.ink : .white)
                    Rectangle().fill(r % 2 == 0 ? .white : Color.ink)
                }
            }
        }
    }
}


// "Ne yedin?" sorusu: yemeğin adı, fiyatı, yeri
struct FoodAskSheet: View {
    let kind: FoodKind
    let together: Bool
    var save: (String, Double?, String?) -> Void
    @Environment(\.dismiss) var dismiss
    @State private var item = ""
    @State private var price = ""
    @State private var place = ""
    @FocusState private var focus: Int?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                VStack(alignment: .leading, spacing: 0) {
                    Text("Ne yedin?").font(.pop(24, .heavy))
                    Text(kind.title + (together ? " · ikinize" : "")).font(.pop(12, .semibold)).foregroundStyle(Color.mute)
                }
                Spacer()
                Button { dismiss() } label: { Image(systemName: "xmark").font(.system(size: 14, weight: .bold)).foregroundStyle(Color.mute).frame(width: 34, height: 34).background(Color.paper, in: Circle()) }
            }
            field("Yemek", "örn. lahmacun, mantı", $item, 0)
            HStack(spacing: 10) {
                field("Fiyat (₺)", "0", $price, 1).keyboardType(.decimalPad).frame(width: 120)
                field("Nerede", kind == .ev ? "evde" : "mekan", $place, 2)
            }
            Text("Fiyat fişteki Harcama satırına eklenir. Boş bırakabilirsin.").font(.pop(11)).foregroundStyle(Color.mute)
            Button {
                let p = Double(price.replacingOccurrences(of: ",", with: ".").filter { "0123456789.".contains($0) })
                save(item.trimmingCharacters(in: .whitespaces), p, place.trimmingCharacters(in: .whitespaces))
                dismiss()
            } label: {
                Text("Kaydet").font(.pop(16, .bold)).foregroundStyle(.white).frame(maxWidth: .infinity).frame(height: 52).background(Color.leaf, in: Capsule())
            }
            .buttonStyle(.plain)
        }
        .padding(20)
        .background(Color.paper.ignoresSafeArea())
        .onAppear { focus = 0 }
    }

    func field(_ label: String, _ hint: String, _ v: Binding<String>, _ i: Int) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.pop(11, .bold)).foregroundStyle(Color.brown)
            TextField(hint, text: v).font(.pop(15)).focused($focus, equals: i)
                .padding(.horizontal, 12).frame(height: 46)
                .background(.white, in: RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.kraft, lineWidth: 2))
        }
    }
}
