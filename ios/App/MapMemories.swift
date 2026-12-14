import SwiftUI
import PhotosUI
import CoreLocation
import UIKit

// MARK: - İlçe sınırları (Resources/istanbul-ilceler.json, sadeleştirilmiş)

struct DistrictShape: Identifiable {
    let name: String
    let rings: [[CGPoint]]      // x = boylam, y = enlem
    let center: CGPoint
    var id: String { name }
}

enum Istanbul {
    static let shapes: [DistrictShape] = {
        guard let url = Bundle.main.url(forResource: "istanbul-ilceler", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let raw = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
        return raw.compactMap { d in
            guard let name = d["name"] as? String, let rings = d["rings"] as? [[[Double]]] else { return nil }
            let pts = rings.map { $0.map { CGPoint(x: $0[0], y: $0[1]) } }
            // etiket: en büyük halkanın ortalaması
            let big = pts.max { $0.count < $1.count } ?? []
            let c = big.isEmpty ? .zero : CGPoint(x: big.map(\.x).reduce(0, +) / Double(big.count), y: big.map(\.y).reduce(0, +) / Double(big.count))
            return DistrictShape(name: name, rings: pts, center: c)
        }
    }()
    static var names: [String] { shapes.map(\.name).sorted { $0.compare($1, locale: Locale(identifier: "tr_TR")) == .orderedAscending } }
    static func center(_ name: String) -> CGPoint? { shapes.first { $0.name == name }?.center }

    // Projeksiyon: derece -> taban nokta (zoom 1)
    static let lonMin = 27.95, lonMax = 29.95, latMin = 40.79, latMax = 41.60
    static let k = cos(41.0 * .pi / 180)
    static let scale: CGFloat = 700          // pt / derece (enlem)
    static var size: CGSize { CGSize(width: (lonMax - lonMin) * k * scale, height: (latMax - latMin) * scale) }
    static func pt(lon: Double, lat: Double) -> CGPoint { CGPoint(x: (lon - lonMin) * k * scale, y: (latMax - lat) * scale) }
    static func geo(_ p: CGPoint) -> (lat: Double, lng: Double) { (latMax - p.y / scale, lonMin + p.x / (k * scale)) }

    static func district(at p: CGPoint) -> String? {
        let g = geo(p)
        for s in shapes { for r in s.rings where inRing(g.lng, g.lat, r) { return s.name } }
        return nil
    }
    static func inRing(_ x: Double, _ y: Double, _ r: [CGPoint]) -> Bool {
        var c = false; var j = r.count - 1
        for i in 0..<r.count {
            if (r[i].y > y) != (r[j].y > y), x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x { c.toggle() }
            j = i
        }
        return c
    }
}

// MARK: - Harita sekmesi

struct MapScreen: View {
    @EnvironmentObject var m: AppModel
    var go: (Route) -> Void = { _ in }
    @State private var data: MapOverview?
    @State private var loc: LocationNow?
    @State private var myPoint: CLLocationCoordinate2D?
    @State private var zoom: CGFloat = 1.7
    @State private var pinch: CGFloat = 1
    @State private var pan: CGSize = .zero
    @State private var drag: CGSize = .zero
    @State private var mode: AddMode?
    @State private var sheet: MapSheet?
    @State private var placing: CGPoint?

    enum AddMode { case place, memory }
    enum MapSheet: Identifiable {
        case district(String), memory(Memory), place(PlaceSpot), newPlace(Double, Double), newMemory(Double?, Double?, String?)
        var id: String {
            switch self {
            case .district(let d): "d\(d)"; case .memory(let x): "m\(x.id)"; case .place(let p): "p\(p.id)"
            case .newPlace(let a, let b): "np\(a)\(b)"; case .newMemory(let a, let b, let d): "nm\(a ?? 0)\(b ?? 0)\(d ?? "")"
            }
        }
    }

    // ikinizin evleri (ilçe merkezleri)
    struct Home: Identifiable { let user: String; let district: String; var id: String { user } }
    static let homes = [Home(user: "yasin", district: "Çekmeköy"), Home(user: "asya", district: "Avcılar")]
    static let tints: [Color] = [Color(hex: 0xF7F1E4), Color(hex: 0xF2E9D8), Color(hex: 0xF5EDE2), Color(hex: 0xEFE6D3)]

    var scale: CGFloat { zoom * pinch }
    var stamped: Set<String> { Set(data?.stamps.map(\.district) ?? []) }

    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .topLeading) {
                Color(hex: 0xCFE2E2)
                mapLayer
                    .scaleEffect(scale, anchor: .topLeading)
                    .offset(x: pan.width + drag.width + initial(g.size).width, y: pan.height + drag.height + initial(g.size).height)
            }
            .frame(width: g.size.width, height: g.size.height, alignment: .topLeading)
            .contentShape(Rectangle())
            .gesture(
                SimultaneousGesture(
                    MagnifyGesture().onChanged { pinch = $0.magnification }.onEnded { v in
                        zoom = min(9, max(0.6, zoom * v.magnification)); pinch = 1
                    },
                    DragGesture(minimumDistance: 4).onChanged { drag = $0.translation }.onEnded { v in
                        pan.width += v.translation.width; pan.height += v.translation.height; drag = .zero
                    }
                )
            )
            .clipped()
            .overlay(alignment: .top) { topBar.frame(width: g.size.width) }
            .overlay(alignment: .bottom) { bottomCard.frame(width: g.size.width) }
        }
        .background(Color(hex: 0xCFE2E2).ignoresSafeArea(edges: .top))
        .toolbar(.hidden, for: .navigationBar)
        .task { await load() }
        .onAppear {
            LocationSync.shared.onUpdate = { l in myPoint = l.coordinate }
            LocationSync.shared.startLive()
            if let l = LocationSync.shared.recent { myPoint = l.coordinate }
        }
        .onDisappear { LocationSync.shared.stopLive(); LocationSync.shared.onUpdate = nil }
        .sheet(item: $sheet, onDismiss: { Task { await load() } }) { s in
            Group {
                switch s {
                case .district(let d): DistrictSheet(district: d, stamp: data?.stamps.first { $0.district == d }, places: data?.places.filter { $0.district == d } ?? []) { next in reopen(next) }
                case .memory(let x): MemoryDetail(memory: x)
                case .place(let p): PlaceSheet(place: p) { next in reopen(next) }
                case .newPlace(let lat, let lng): NewPlaceSheet(lat: lat, lng: lng)
                case .newMemory(let lat, let lng, let d): AddMemorySheet(lat: lat, lng: lng, district: d)
                }
            }
            .environmentObject(m)
        }
    }

    func reopen(_ next: MapSheet) { sheet = nil; DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { sheet = next } }

    /// Açılışta Avrupa ve Anadolu yakası birlikte, Boğaz ortada
    func initial(_ s: CGSize) -> CGSize {
        let c = Istanbul.pt(lon: 29.0, lat: 41.035)
        return CGSize(width: s.width / 2 - c.x * scale, height: s.height * 0.47 - c.y * scale)
    }

    var mapLayer: some View {
        let size = Istanbul.size
        return ZStack(alignment: .topLeading) {
            Canvas { ctx, _ in
                // kıyı gölgesi: tüm kara biraz kaydırılmış koyu tonla
                var land = Path()
                for s in Istanbul.shapes { land.addPath(path(s)) }
                ctx.fill(land.offsetBy(dx: 0, dy: 2.5), with: .color(Color(hex: 0xA9C6C6)))
                for (i, s) in Istanbul.shapes.enumerated() {
                    let p = path(s)
                    let on = stamped.contains(s.name)
                    ctx.fill(p, with: .color(on ? Color(hex: 0xC4D8AE) : Self.tints[i % Self.tints.count]))
                    ctx.stroke(p, with: .color(.white), lineWidth: 1.6)
                    if on { ctx.stroke(p, with: .color(Color.leaf.opacity(0.55)), style: StrokeStyle(lineWidth: 0.8, dash: [3, 2])) }
                }
                // evden eve kesikli yol
                if let a = Istanbul.center("Çekmeköy"), let b = Istanbul.center("Avcılar") {
                    let pa = Istanbul.pt(lon: a.x, lat: a.y), pb = Istanbul.pt(lon: b.x, lat: b.y)
                    var arc = Path(); arc.move(to: pa)
                    arc.addQuadCurve(to: pb, control: CGPoint(x: (pa.x + pb.x) / 2, y: min(pa.y, pb.y) - 60))
                    ctx.stroke(arc, with: .color(Color.burg.opacity(0.55)), style: StrokeStyle(lineWidth: 1.4, lineCap: .round, dash: [4, 4]))
                }
                for s in Istanbul.shapes where !stamped.contains(s.name) {
                    let t = Text(s.name).font(.pop(6.5, .semibold)).foregroundColor(Color(hex: 0xA08F78))
                    ctx.draw(t, at: Istanbul.pt(lon: s.center.x, lat: s.center.y))
                }
            }
            .frame(width: size.width, height: size.height)
            .contentShape(Rectangle())
            .onTapGesture(coordinateSpace: .local) { p in tapped(p) }

            // pullar: gittiğiniz ilçelerin ortasında yuvarlak damga
            ForEach(data?.stamps ?? [], id: \.district) { st in
                if let c = Istanbul.center(st.district) {
                    StampBadge(district: st.district, day: st.first_day)
                        .scaleEffect(min(1, 1.3 / scale) * 0.55 * max(1, scale / 2))
                        .position(Istanbul.pt(lon: c.x, lat: c.y))
                        .onTapGesture { sheet = .district(st.district) }
                }
            }
            ForEach(Self.homes) { h in
                if let c = Istanbul.center(h.district) {
                    VStack(spacing: 1) {
                        Image(systemName: "house.fill").font(.system(size: 12, weight: .bold)).foregroundStyle(.white)
                            .frame(width: 24, height: 24).background(Color.of(h.user), in: RoundedRectangle(cornerRadius: 7))
                        Text(h.user == m.me ? "evim" : "\(m.name(h.user))'nın evi").font(.pop(8, .bold)).foregroundStyle(Color.ink)
                            .padding(.horizontal, 4).background(.white.opacity(0.85), in: Capsule())
                    }
                    .scaleEffect(1 / scale)
                    .position(Istanbul.pt(lon: c.x, lat: c.y + 0.012))
                }
            }
            ForEach(pins) { pin in
                pin.view(scale: scale).position(pin.point).onTapGesture { sheet = pin.sheet }
            }
            if let placing {
                Image(systemName: mode == .memory ? "camera.circle.fill" : "mappin.circle.fill")
                    .font(.system(size: 30)).foregroundStyle(Color.burg).scaleEffect(1 / scale).position(placing)
            }
        }
        .frame(width: size.width, height: size.height, alignment: .topLeading)
    }

    func path(_ s: DistrictShape) -> Path {
        var p = Path()
        for r in s.rings {
            guard let f = r.first else { continue }
            p.move(to: Istanbul.pt(lon: f.x, lat: f.y))
            for q in r.dropFirst() { p.addLine(to: Istanbul.pt(lon: q.x, lat: q.y)) }
            p.closeSubpath()
        }
        return p
    }

    func tapped(_ p: CGPoint) {
        if let mode {
            let g = Istanbul.geo(p)
            placing = p
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                sheet = mode == .place ? .newPlace(g.lat, g.lng) : .newMemory(g.lat, g.lng, nil)
                self.mode = nil; placing = nil
            }
            return
        }
        if let d = Istanbul.district(at: p) { sheet = .district(d) }
    }

    // ---- iğneler
    struct Pin: Identifiable {
        let id: String; let point: CGPoint; let sheet: MapSheet?; let kind: Kind
        enum Kind { case memory(Memory), place(PlaceSpot), cat(String, String) }
        @ViewBuilder func view(scale: CGFloat) -> some View {
            Group {
                switch kind {
                case .memory(let x):
                    AsyncImage(url: API.shared.imageURL(x.url)) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                        .frame(width: 34, height: 34).clipped()
                        .padding(3).padding(.bottom, 6).background(.white)
                        .shadow(color: .black.opacity(0.2), radius: 2, y: 1)
                        .rotationEffect(.degrees(Double((x.id * 37) % 13) - 6))
                case .place(let p):
                    VStack(spacing: 1) {
                        Image(systemName: p.status == "gidilecek" ? "mappin.circle.fill" : "checkmark.circle.fill")
                            .font(.system(size: 24)).foregroundStyle(p.status == "gidilecek" ? Color.burg : Color.leaf)
                            .background(Circle().fill(.white).padding(3))
                        Text(p.name).font(.pop(9, .bold)).foregroundStyle(Color.ink).padding(.horizontal, 5).padding(.vertical, 1)
                            .background(.white.opacity(0.9), in: Capsule()).lineLimit(1)
                    }
                case .cat(let u, let label):
                    VStack(spacing: 2) {
                        CatImage(key: "\(u)-steps", height: 42).frame(width: 42, height: 42).background(Circle().fill(.white)).clipShape(Circle())
                            .overlay(Circle().stroke(Color.of(u), lineWidth: 3))
                        Text(label).font(.pop(9, .bold)).foregroundStyle(.white).padding(.horizontal, 6).padding(.vertical, 1)
                            .background(Color.of(u), in: Capsule())
                    }
                }
            }
            .scaleEffect(1 / scale)
        }
    }

    var pins: [Pin] {
        var out: [Pin] = []
        var perDistrict: [String: Int] = [:]
        for x in data?.memories ?? [] {
            var pt: CGPoint
            if let lat = x.lat, let lng = x.lng { pt = Istanbul.pt(lon: lng, lat: lat) }
            else if let d = x.district, let c = Istanbul.center(d) {
                let n = perDistrict[d, default: 0]; perDistrict[d] = n + 1
                pt = Istanbul.pt(lon: c.x, lat: c.y)
                pt.x += CGFloat((n % 3) - 1) * 14 + 18; pt.y += CGFloat(n / 3) * 14 - 16
            } else { continue }
            out.append(Pin(id: "m\(x.id)", point: pt, sheet: .memory(x), kind: .memory(x)))
        }
        for p in data?.places ?? [] where p.status != "begenmedik" {
            out.append(Pin(id: "p\(p.id)", point: Istanbul.pt(lon: p.lng, lat: p.lat), sheet: .place(p), kind: .place(p)))
        }
        if let p = loc?.partner, p.known, let lat = p.lat, let lng = p.lng {
            out.append(Pin(id: "partner", point: Istanbul.pt(lon: lng, lat: lat), sheet: nil, kind: .cat(p.user, m.name(p.user))))
        }
        if let c = myPoint ?? serverMe {
            out.append(Pin(id: "me", point: Istanbul.pt(lon: c.longitude, lat: c.latitude), sheet: nil, kind: .cat(m.me, "sen")))
        }
        return out
    }

    var serverMe: CLLocationCoordinate2D? {
        guard let w = loc?.me, let la = w.lat, let lo = w.lng else { return nil }
        return CLLocationCoordinate2D(latitude: la, longitude: lo)
    }

    var topBar: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Text("Haritamız").font(.pop(20, .heavy))
                Text("\(stamped.count)/39 ilçe · \(data?.memories.count ?? 0) anı · \(data?.places.filter { $0.status == "gidilecek" }.count ?? 0) plan")
                    .font(.pop(11, .semibold)).foregroundStyle(Color.mute)
            }
            .padding(.horizontal, 14).padding(.vertical, 7).background(.white, in: RoundedRectangle(cornerRadius: 16))
            Spacer(minLength: 0)
            Button { withAnimation(.spring) { zoom = 1.7; pan = .zero } } label: {
                Image(systemName: "scope").font(.system(size: 15, weight: .bold)).foregroundStyle(Color.ink).frame(width: 42, height: 42).background(.white, in: Circle())
            }
            Menu {
                Button { mode = .place } label: { Label("Buraya gidelim", systemImage: "mappin.and.ellipse") }
                Button { mode = .memory } label: { Label("Haritadan yer seçip anı ekle", systemImage: "camera") }
                Button { sheet = .newMemory(nil, nil, nil) } label: { Label("İlçe seçip anı ekle", systemImage: "photo.on.rectangle") }
            } label: {
                Image(systemName: "plus").font(.system(size: 18, weight: .bold)).foregroundStyle(.white).frame(width: 42, height: 42).background(Color.burg, in: Circle())
            }
        }
        .padding(.horizontal, 14).padding(.top, 6)
    }

    var bottomCard: some View {
        VStack(spacing: 8) {
            if let mode {
                HStack {
                    Image(systemName: mode == .place ? "mappin.and.ellipse" : "camera")
                    Text(mode == .place ? "Gitmek istediğin yere dokun" : "Anının çekildiği yere dokun").font(.pop(13, .bold))
                    Spacer()
                    Button("Vazgeç") { self.mode = nil }.font(.pop(12, .bold))
                }
                .foregroundStyle(.white).padding(.horizontal, 16).frame(height: 46).background(Color.ink, in: Capsule())
            }
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Image(systemName: "location.fill").font(.system(size: 12)).foregroundStyle(Color.leaf)
                    Text(locationText).font(.pop(12, .bold)).lineLimit(1)
                    Spacer()
                    if LocationSync.shared.denied {
                        Button("Ayarlar") { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } }.font(.pop(12, .bold))
                    } else if !LocationSync.shared.authorized {
                        Button("Paylaş") { LocationSync.shared.start(); LocationSync.shared.startLive() }.font(.pop(12, .bold))
                    }
                }
                Button { go(.pasaport) } label: {
                    HStack(spacing: 8) {
                        VStack(alignment: .leading, spacing: 0) {
                            Text("Pasaport").font(.pop(14, .heavy)).foregroundStyle(Color.ink)
                            Text("\(stamped.count)/39 pul").font(.pop(10, .semibold)).foregroundStyle(Color.mute)
                        }
                        ScrollView(.horizontal) {
                            HStack(spacing: 6) {
                                ForEach(data?.stamps ?? [], id: \.district) { st in
                                    StampBadge(district: st.district, day: st.first_day).scaleEffect(0.62).frame(width: 46, height: 46)
                                }
                            }
                        }
                        .scrollIndicators(.hidden)
                        Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).foregroundStyle(Color.mute)
                    }
                }
                .buttonStyle(.plain)
            }
            .padding(14).background(Color.paper, in: RoundedRectangle(cornerRadius: 22))
            .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
        }
        .padding(.horizontal, 12).padding(.bottom, 8)
    }

    var locationText: String {
        if LocationSync.shared.denied { return "Konum izni kapalı" }
        var parts: [String] = []
        if let d = loc?.me?.district { parts.append("Sen \(d)") } else if myPoint != nil, let p = myPoint { parts.append("Sen \(Istanbul.district(at: Istanbul.pt(lon: p.longitude, lat: p.latitude)) ?? "buradasın")") }
        if let p = loc?.partner, p.known, let d = p.district { parts.append("\(m.name(p.user)) \(d)") }
        else { parts.append("\(m.name(m.partner)) henüz konum paylaşmadı") }
        if let km = loc?.distance?.km { parts.append(loc?.distance?.together == true ? "birliktesiniz" : "\(km < 10 ? String(format: "%.1f", km) : String(Int(km))) km") }
        return parts.joined(separator: " · ")
    }

    func load() async {
        async let a = try? API.shared.mapOverview()
        async let b = try? API.shared.locationNow()
        let (d, l) = await (a, b)
        data = d ?? data; loc = l ?? loc
    }
}

/// Yuvarlak pasaport damgası
struct StampBadge: View {
    let district: String
    let day: String?
    var body: some View {
        ZStack {
            Circle().fill(Color.paper.opacity(0.92))
            Circle().strokeBorder(Color.burg, lineWidth: 2.5)
            Circle().inset(by: 5).strokeBorder(Color.burg, style: StrokeStyle(lineWidth: 1, dash: [2, 2]))
            VStack(spacing: 0) {
                Text(district.uppercased(with: Locale(identifier: "tr_TR"))).font(.pop(8, .heavy)).lineLimit(1).minimumScaleFactor(0.5)
                Image(systemName: "heart.fill").font(.system(size: 8))
                Text(shortDay(day)).font(.pop(7, .bold))
            }
            .foregroundStyle(Color.burg).padding(.horizontal, 8)
        }
        .frame(width: 66, height: 66)
        .rotationEffect(.degrees(Double(district.count * 7 % 17) - 8))
    }
    func shortDay(_ d: String?) -> String {
        guard let d, d.count == 10 else { return "" }
        let mon = ["", "Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]
        let p = d.split(separator: "-"); guard p.count == 3, let mi = Int(p[1]), let di = Int(p[2]) else { return d }
        return "\(di) \(mon[mi]) \(p[0].suffix(2))"
    }
}

// MARK: - İlçe kartı

struct DistrictSheet: View {
    @EnvironmentObject var m: AppModel
    let district: String
    let stamp: MapOverview.StampRow?
    let places: [PlaceSpot]
    var open: (MapScreen.MapSheet) -> Void
    @State private var mems: [Memory] = []

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(alignment: .firstTextBaseline) {
                        Text(district).font(.pop(26, .heavy))
                        Spacer()
                        if let stamp {
                            Text("Pul · \(dayText(stamp.first_day))").font(.pop(11, .bold)).foregroundStyle(Color.leaf)
                                .padding(.horizontal, 10).padding(.vertical, 4).overlay(Capsule().stroke(Color.leaf, lineWidth: 1.5)).rotationEffect(.degrees(-3))
                        }
                    }
                    if let n = stamp?.note { Text(n).font(.pop(13, .semibold)).foregroundStyle(Color.burg) }
                    if stamp == nil { Text("Henüz birlikte gelmediniz. Buraya bir anı eklerseniz pulu kazanırsınız.").font(.pop(12)).foregroundStyle(Color.mute) }

                    if !mems.isEmpty {
                        Text("Burada çektiklerimiz").font(.pop(15, .heavy)).padding(.top, 4)
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                            ForEach(mems) { x in
                                Button { open(.memory(x)) } label: { MemoryPolaroid(memory: x, height: 96) }.buttonStyle(.plain)
                            }
                        }
                    }
                    if !places.isEmpty {
                        Text("Gidilecekler").font(.pop(15, .heavy)).padding(.top, 4)
                        ForEach(places) { p in
                            Button { open(.place(p)) } label: {
                                HStack {
                                    Image(systemName: p.status == "gidilecek" ? "mappin.circle.fill" : "checkmark.circle.fill").foregroundStyle(p.status == "gidilecek" ? Color.burg : Color.leaf)
                                    Text(p.name).font(.pop(14, .bold)); Spacer(); Text(m.name(p.created_by)).font(.pop(11)).foregroundStyle(Color.mute)
                                }
                                .padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    HStack(spacing: 8) {
                        Button { open(.newMemory(nil, nil, district)) } label: {
                            Label("Anı ekle", systemImage: "camera").font(.pop(14, .bold)).frame(maxWidth: .infinity).frame(height: 48)
                                .background(Color.burg, in: Capsule()).foregroundStyle(.white)
                        }
                        Button {
                            if let c = Istanbul.center(district) { open(.newPlace(c.y, c.x)) }
                        } label: {
                            Label("Buraya gidelim", systemImage: "mappin").font(.pop(14, .bold)).frame(maxWidth: .infinity).frame(height: 48)
                                .background(Color.leaf, in: Capsule()).foregroundStyle(.white)
                        }
                    }
                    .padding(.top, 6)
                }
                .padding(20)
            }
            .background(Color.paper)
        }
        .presentationDetents([.medium, .large])
        .task { mems = (try? await API.shared.memories(district: district)) ?? [] }
    }
}

func dayText(_ d: String?) -> String {
    guard let d else { return "" }
    let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.timeZone = Config.istanbul.timeZone
    guard let date = f.date(from: d) else { return d }
    return date.formatted(.dateTime.day().month(.wide).year().locale(Locale(identifier: "tr_TR")))
}

// MARK: - Yer kartı ("buraya gidelim")

struct PlaceSheet: View {
    @EnvironmentObject var m: AppModel
    let place: PlaceSpot
    var open: (MapScreen.MapSheet) -> Void
    @Environment(\.dismiss) var dismiss
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(place.name).font(.pop(24, .heavy)).padding(.top, 24)
            Text("\(place.district ?? "") · \(m.name(place.created_by)) ekledi").font(.pop(12)).foregroundStyle(Color.mute)
            if let n = place.note { Text(n).font(.pop(14)) }
            HStack(spacing: 8) {
                action(place.status == "gittik" ? "Gittik" : "Gittik mi?", "checkmark", .leaf) { try await API.shared.setPlaceStatus(place.id, "gittik") }
                action("Beğenmedik", "hand.thumbsdown", .brown) { try await API.shared.setPlaceStatus(place.id, "begenmedik") }
            }
            Button { open(.newMemory(place.lat, place.lng, nil)) } label: {
                Label("Burada çektiğimiz fotoğrafı ekle", systemImage: "camera").font(.pop(14, .bold)).frame(maxWidth: .infinity).frame(height: 48)
                    .background(Color.burg, in: Capsule()).foregroundStyle(.white)
            }
            Button(role: .destructive) { m.run { try await API.shared.deletePlace(place.id) }; dismiss() } label: {
                Text("Listeden kaldır").font(.pop(13, .bold)).frame(maxWidth: .infinity)
            }
            .padding(.top, 4)
            Spacer()
        }
        .padding(.horizontal, 20).background(Color.paper)
        .presentationDetents([.medium])
    }
    func action(_ t: String, _ icon: String, _ c: Color, _ work: @escaping () async throws -> Void) -> some View {
        Button { m.run { try await work() }; dismiss() } label: {
            Label(t, systemImage: icon).font(.pop(13, .bold)).frame(maxWidth: .infinity).frame(height: 44)
                .background(.white, in: Capsule()).overlay(Capsule().stroke(c, lineWidth: 2)).foregroundStyle(c)
        }
    }
}

struct NewPlaceSheet: View {
    @EnvironmentObject var m: AppModel
    let lat: Double, lng: Double
    @Environment(\.dismiss) var dismiss
    @State private var name = ""
    @State private var note = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Buraya gidelim").font(.pop(24, .heavy)).padding(.top, 24)
            Text(Istanbul.district(at: Istanbul.pt(lon: lng, lat: lat)) ?? "İstanbul").font(.pop(13, .bold)).foregroundStyle(Color.leaf)
            TextField("Neresi? (ör. Moda sahili, o kahveci)", text: $name).font(.pop(15)).padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
            TextField("Not (isteğe bağlı)", text: $note).font(.pop(14)).padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
            Button {
                let n = name.trimmingCharacters(in: .whitespaces)
                m.run { _ = try await API.shared.addPlace(name: n, lat: lat, lng: lng, note: note) }
                dismiss()
            } label: {
                Text("Ekle, \(m.name(m.partner))'a haber ver").font(.pop(15, .bold)).frame(maxWidth: .infinity).frame(height: 50)
                    .background(Color.burg, in: Capsule()).foregroundStyle(.white)
            }
            .disabled(name.trimmingCharacters(in: .whitespaces).isEmpty)
            Spacer()
        }
        .padding(.horizontal, 20).background(Color.paper)
        .presentationDetents([.medium])
    }
}

// MARK: - Anı ekle

struct AddMemorySheet: View {
    @EnvironmentObject var m: AppModel
    var lat: Double?
    var lng: Double?
    var district: String?
    var onDone: (Memory) -> Void = { _ in }
    @Environment(\.dismiss) var dismiss
    @State private var image: UIImage?
    @State private var item: PhotosPickerItem?
    @State private var camera = false
    @State private var title = ""
    @State private var note = ""
    @State private var date = Date()
    @State private var pickedDistrict: String?
    @State private var useHere = false
    @State private var busy = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Text("Anı ekle").font(.pop(24, .heavy)).padding(.top, 8)
                    ZStack {
                        if let image { Image(uiImage: image).resizable().scaledToFill() }
                        else {
                            VStack(spacing: 6) {
                                Image(systemName: "photo.badge.plus").font(.system(size: 30))
                                Text("Fotoğraf seç").font(.pop(13, .bold))
                            }
                            .foregroundStyle(Color.brown)
                        }
                    }
                    .frame(maxWidth: .infinity).frame(height: 240).clipped()
                    .background(Color.kraft).clipShape(RoundedRectangle(cornerRadius: 16))
                    HStack(spacing: 8) {
                        PhotosPicker(selection: $item, matching: .images) {
                            Label("Galeri", systemImage: "photo").font(.pop(13, .bold)).frame(maxWidth: .infinity).frame(height: 42).background(.white, in: Capsule())
                        }
                        Button { camera = true } label: {
                            Label("Çek", systemImage: "camera").font(.pop(13, .bold)).frame(maxWidth: .infinity).frame(height: 42).background(.white, in: Capsule())
                        }
                    }
                    .foregroundStyle(Color.ink)
                    TextField("Başlık (ör. Moda'da gün batımı)", text: $title).font(.pop(15)).padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
                    TextField("Not", text: $note, axis: .vertical).font(.pop(14)).lineLimit(2...4).padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
                    DatePicker("Tarih", selection: $date, in: ...Date(), displayedComponents: .date).font(.pop(14, .semibold))
                        .environment(\.locale, Locale(identifier: "tr_TR"))
                    HStack {
                        Text("Yer").font(.pop(14, .semibold))
                        Spacer()
                        if lat != nil {
                            Text(Istanbul.district(at: Istanbul.pt(lon: lng ?? 0, lat: lat ?? 0)) ?? "Haritadan seçildi").font(.pop(13, .bold)).foregroundStyle(Color.leaf)
                        } else {
                            Menu {
                                if LocationSync.shared.recent != nil { Button("Şu anki konumum") { useHere = true; pickedDistrict = nil } }
                                Button("Yer yok") { pickedDistrict = nil; useHere = false }
                                ForEach(Istanbul.names, id: \.self) { d in Button(d) { pickedDistrict = d; useHere = false } }
                            } label: {
                                Text(useHere ? "Şu anki konumum" : (pickedDistrict ?? "İlçe seç")).font(.pop(13, .bold)).foregroundStyle(Color.burg)
                            }
                        }
                    }
                    .padding(12).background(.white, in: RoundedRectangle(cornerRadius: 12))
                    Button { save() } label: {
                        Group { if busy { ProgressView().tint(.white) } else { Text("Anı kutusuna koy").font(.pop(15, .bold)) } }
                            .frame(maxWidth: .infinity).frame(height: 50).background(Color.burg, in: Capsule()).foregroundStyle(.white)
                    }
                    .disabled(image == nil || busy)
                    .opacity(image == nil ? 0.5 : 1)
                }
                .padding(20)
            }
            .background(Color.paper)
        }
        .onAppear { pickedDistrict = district }
        .onChange(of: item) { _, it in
            Task { if let d = try? await it?.loadTransferable(type: Data.self), let img = UIImage(data: d) { image = img } }
        }
        .fullScreenCover(isPresented: $camera) { CameraPicker { image = $0 }.ignoresSafeArea() }
    }

    func save() {
        guard let image else { return }
        busy = true
        let (jpg, w, h) = PhotoDayView.jpeg(image)
        let f = DateFormatter(); f.dateFormat = "yyyy-MM-dd"; f.timeZone = Config.istanbul.timeZone
        var la = lat, lo = lng
        if useHere, let here = LocationSync.shared.recent { la = here.coordinate.latitude; lo = here.coordinate.longitude }
        Task {
            defer { busy = false }
            do {
                let x = try await API.shared.addMemory(jpeg: jpg, width: w, height: h, title: title, note: note, day: f.string(from: date),
                                                       district: la == nil ? pickedDistrict : nil, lat: la, lng: lo)
                onDone(x); dismiss()
            } catch { m.error = error.localizedDescription }
        }
    }
}

// MARK: - Anı kutusu sayfası

struct MemoryPolaroid: View {
    let memory: Memory
    var height: CGFloat = 120
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            AsyncImage(url: API.shared.imageURL(memory.url)) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                .frame(height: height).frame(maxWidth: .infinity).clipped()
            Text(memory.title ?? memory.district ?? " ").font(.pop(10, .semibold)).italic().foregroundStyle(Color.ink).lineLimit(1).padding(.horizontal, 2)
        }
        .padding(5).padding(.bottom, 4).background(.white)
        .overlay(Rectangle().stroke(Color(hex: 0xE3DCCD), lineWidth: 1))
        .rotationEffect(.degrees(Double((memory.id * 37) % 9) - 4))
    }
}

struct MemoriesView: View {
    @EnvironmentObject var m: AppModel
    @State private var list: [Memory] = []
    @State private var adding = false
    @State private var open: Memory?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                HStack(alignment: .firstTextBaseline) {
                    Text("Anı kutumuz").font(.pop(28, .heavy)).tracking(-0.8)
                    Spacer()
                    Text("\(list.count) anı").font(.pop(12, .bold)).foregroundStyle(Color.burg)
                }
                if let first = list.first(where: { $0.day == "2026-10-21" }) ?? list.last {
                    Button { open = first } label: {
                        VStack(spacing: 6) {
                            AsyncImage(url: API.shared.imageURL(first.url)) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                                .frame(width: 230, height: 250).clipped()
                            Text("\(first.title ?? "") · \(dayText(first.day))").font(.pop(13, .medium)).italic().foregroundStyle(Color.ink)
                        }
                        .padding(8).padding(.bottom, 4).background(.white)
                        .shadow(color: .black.opacity(0.12), radius: 6, y: 3)
                        .rotationEffect(.degrees(-3))
                        .overlay(alignment: .top) { Rectangle().fill(Color(hex: 0xE8D9B5).opacity(0.85)).frame(width: 70, height: 20).rotationEffect(.degrees(4)).offset(y: -8) }
                    }
                    .buttonStyle(.plain).frame(maxWidth: .infinity).padding(.vertical, 8)
                }
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 14), GridItem(.flexible(), spacing: 14)], spacing: 18) {
                    ForEach(list) { x in Button { open = x } label: { MemoryPolaroid(memory: x, height: 130) }.buttonStyle(.plain) }
                    Button { adding = true } label: {
                        VStack(spacing: 4) { Image(systemName: "plus").font(.system(size: 20, weight: .bold)); Text("Anı ekle").font(.pop(13, .bold)) }
                            .foregroundStyle(Color.brown).frame(maxWidth: .infinity).frame(height: 160)
                            .background(.white.opacity(0.5)).overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(Color.brown, style: StrokeStyle(lineWidth: 2, dash: [6, 4])))
                            .rotationEffect(.degrees(2))
                    }
                    .buttonStyle(.plain)
                }
                if list.isEmpty {
                    Text("Henüz anı yok. İlk fotoğrafı ekleyin, haritada yerine iğne olarak düşsün.").font(.pop(13)).foregroundStyle(Color.mute)
                }
            }
            .padding(.horizontal, 18).padding(.bottom, 30)
        }
        .scrollIndicators(.hidden)
        .background(Color.paper.ignoresSafeArea())
        .task { await load() }
        .refreshable { await load() }
        .sheet(isPresented: $adding, onDismiss: { Task { await load() } }) { AddMemorySheet().environmentObject(m) }
        .sheet(item: $open, onDismiss: { Task { await load() } }) { MemoryDetail(memory: $0).environmentObject(m) }
    }
    func load() async { list = (try? await API.shared.memories()) ?? list }
}

struct MemoryDetail: View {
    @EnvironmentObject var m: AppModel
    @State var memory: Memory
    @Environment(\.dismiss) var dismiss
    @State private var confirm = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                AsyncImage(url: API.shared.imageURL(memory.url)) { $0.resizable().scaledToFit() } placeholder: { Color.kraft.frame(height: 300) }
                    .clipShape(RoundedRectangle(cornerRadius: 14)).padding(.top, 20)
                Text(memory.title ?? "Anı").font(.pop(22, .heavy))
                HStack(spacing: 8) {
                    if let d = memory.day { Label(dayText(d), systemImage: "calendar").font(.pop(12, .semibold)) }
                    Menu {
                        ForEach(Istanbul.names, id: \.self) { d in Button(d) { move(d) } }
                    } label: {
                        Label(memory.district ?? "Yer seç", systemImage: "mappin").font(.pop(12, .bold))
                            .padding(.horizontal, 10).frame(height: 30).background(Color.kraft, in: Capsule())
                    }
                }
                .foregroundStyle(Color.ink)
                if let n = memory.note { Text(n).font(.pop(14)) }
                if let u = memory.user { Text("\(m.name(u)) ekledi").font(.pop(11)).foregroundStyle(Color.mute) }
                Button(role: .destructive) { confirm = true } label: { Label("Anıyı sil", systemImage: "trash").font(.pop(13, .bold)) }.padding(.top, 8)
            }
            .padding(.horizontal, 20)
        }
        .background(Color.paper)
        .alert("Anı silinsin mi?", isPresented: $confirm) {
            Button("Sil", role: .destructive) { m.run { try await API.shared.deleteMemory(memory.id) }; dismiss() }
            Button("Vazgeç", role: .cancel) {}
        }
    }
    func move(_ d: String) {
        Task {
            do { memory = try await API.shared.updateMemory(memory.id, ["district": d, "lat": NSNull(), "lng": NSNull()]) }
            catch { m.error = error.localizedDescription }
        }
    }
}
