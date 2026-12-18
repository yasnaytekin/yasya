import SwiftUI
import PhotosUI
import UIKit

// MARK: - Günün fotoğrafı

struct PhotoDayView: View {
    @EnvironmentObject var m: AppModel
    @State private var today: DayPhotos?
    @State private var month: [DayPhotos] = []
    @State private var pickerItem: PhotosPickerItem?
    @State private var showCamera = false
    @State private var pending: Pending?
    @State private var caption = ""
    @State private var uploading = false
    @State private var viewing: ViewerStart?
    struct ViewerStart: Identifiable { let id = UUID(); let index: Int }
    struct DayViewer: Identifiable { let id = UUID(); let day: String; let photos: [DayPhotos.Moment] }
    @State private var dayViewer: DayViewer?
    private let cal = Config.istanbul

    var body: some View {
        Group {
            Screen(title: "Günün fotoğrafı") {
                todayCard
                HStack(alignment: .firstTextBaseline) {
                    Text(monthTitle(Date())).font(.pop(17, .heavy))
                    Spacer()
                    Text("\(month.filter(\.complete).count) gün tamam").font(.pop(12)).foregroundStyle(Color.mute)
                }
                monthGrid
                NavigationLink { AlbumView(month: prevMonthKey) } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 1) {
                            Text("\(monthName(prevMonthKey))'da neler yaptık?").font(.pop(14, .heavy))
                            Text("Aylık albüm").font(.pop(11)).foregroundStyle(Color(hex: 0xCDBFAE))
                        }
                        Spacer()
                        Image(systemName: "chevron.right").font(.system(size: 15, weight: .bold))
                    }
                    .foregroundStyle(.white).padding(14).background(Color.ink, in: RoundedRectangle(cornerRadius: 16))
                }
                NavigationLink { AlbumView(month: monthKey(Date())) } label: {
                    Text("Bu ayın albümü (devam ediyor)").font(.pop(12, .semibold)).foregroundStyle(Color.mute)
                }
            }
            .task { await load() }
            .onChange(of: pickerItem) { _, item in
                Task { if let d = try? await item?.loadTransferable(type: Data.self), let img = UIImage(data: d) { pending = Pending(image: img) } }
            }
            // çek → polaroidin altına not yaz → gönder
            .fullScreenCover(isPresented: $showCamera) { CameraPicker(caption: true) { img, cap in Task { await upload(img, caption: cap) } } }
            .sheet(item: $pending) { p in uploadSheet(p.image) }
            .fullScreenCover(item: $dayViewer) { v in
                PhotoViewer(photos: v.photos, index: 0, day: v.day) { await load() }
            }
            .fullScreenCover(item: $viewing) { v in
                PhotoViewer(photos: (today?.all ?? []).filter { !$0.locked }, index: v.index, day: today?.day ?? "") { await load(); await m.refresh() }
            }
        }
    }

    struct Pending: Identifiable { let id = UUID(); let image: UIImage }

    // ---- bugün
    var todayCard: some View {
        VStack(spacing: 12) {
            Text(Date().formatted(.dateTime.day().month(.wide).weekday(.wide).locale(Locale(identifier: "tr_TR"))).uppercased(with: Locale(identifier: "tr_TR")))
                .font(.pop(11, .bold)).tracking(1).foregroundStyle(Color.brown)
            HStack(spacing: 6) {
                polaroid(m.me == "asya" ? "asya" : "yasin", rot: -4)
                polaroid(m.partner, rot: 3)
            }
            HStack(spacing: 10) {
                Text(statusText).font(.pop(12)).lineLimit(3)
                Spacer(minLength: 4)
                Menu {
                    Button { showCamera = true } label: { Label("Fotoğraf çek", systemImage: "camera") }
                    PhotosPicker(selection: $pickerItem, matching: .images) { Label("Galeriden seç", systemImage: "photo") }
                } label: {
                    Text(today?.of(m.me) == nil ? "Çek" : "Yeni an").font(.pop(13, .bold)).foregroundStyle(.white)
                        .padding(.horizontal, 16).frame(height: 38).background(Color.leaf, in: Capsule())
                }
            }
            .padding(.horizontal, 12).padding(.vertical, 8).background(.white, in: RoundedRectangle(cornerRadius: 14))
            momentsStrip
        }
        .padding(.vertical, 16).padding(.horizontal, 10).frame(maxWidth: .infinity)
        .background(Color.kraft, in: RoundedRectangle(cornerRadius: 22))
    }

    // Günün bütün anları (ilk fotoğraf + sonradan atılanlar)
    @ViewBuilder var momentsStrip: some View {
        let all = today?.all ?? []
        if all.count > 2 || all.contains(where: { $0.kind == "moment" }) {
            VStack(alignment: .leading, spacing: 6) {
                Text("Bugünün anları · \(all.count)").font(.pop(12, .heavy)).foregroundStyle(Color.brown).padding(.horizontal, 4)
                ScrollView(.horizontal) {
                    HStack(spacing: 8) {
                        ForEach(all, id: \.uid) { p in momentTile(p) }
                    }
                    .padding(.horizontal, 4).padding(.vertical, 2)
                }
                .scrollIndicators(.hidden)
            }
        }
    }
    func momentTile(_ p: DayPhotos.Moment) -> some View {
        Button { open(p) } label: {
            VStack(spacing: 0) {
                ZStack {
                    if !p.locked, let url = API.shared.imageURL(p.url) {
                        AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { Color.paper }
                    } else {
                        Color.kraft.overlay(Image(systemName: "lock.fill").font(.system(size: 16)).foregroundStyle(Color.mute))
                    }
                }
                .frame(width: 84, height: 96).clipped()
                HStack(spacing: 4) {
                    Circle().fill(Color.of(p.user)).frame(width: 6, height: 6)
                    Text(timeOf(p.at)).font(.pop(10, .bold)).foregroundStyle(Color.mute)
                }
                .frame(height: 20)
            }
            .padding([.horizontal, .top], 5).background(.white)
            .shadow(color: Color.ink.opacity(0.1), radius: 4, y: 3)
        }
        .buttonStyle(.plain)
    }
    func open(_ p: DayPhotos.Moment?) {
        guard let p, !p.locked, let i = (today?.all ?? []).filter({ !$0.locked }).firstIndex(where: { $0.uid == p.uid }) else { return }
        viewing = ViewerStart(index: i)
    }
    func upload(_ img: UIImage, caption cap: String) async {
        uploading = true
        let (data, w, h) = Self.jpeg(img)
        do {
            let first = today?.of(m.me) == nil
            today = try await API.shared.uploadPhoto(jpeg: data, caption: cap, width: w, height: h)
            m.notice = first ? "Günün fotoğrafı gönderildi" : "Yeni an paylaşıldı"; Sound.pop()
        } catch { m.error = error.localizedDescription }
        uploading = false
        await load(); await m.refresh()
    }
    func timeOf(_ s: String) -> String {
        let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        guard let d = f.date(from: s) ?? ISO8601DateFormatter().date(from: s) else { return "" }
        return d.formatted(.dateTime.hour().minute().locale(Locale(identifier: "tr_TR")))
    }

    var statusText: AttributedString {
        let mine = today?.of(m.me) != nil, theirs = today?.of(m.partner) != nil
        let p = m.name(m.partner)
        switch (mine, theirs) {
        case (true, true): return AttributedString("Günün kolajı tamam.")
        case (false, true): return (try? AttributedString(markdown: "**\(p) fotoğrafını attı.** Sen de atınca ikisi yan yana açılır.")) ?? AttributedString("\(p) fotoğrafını attı.")
        case (true, false): return AttributedString("Seninki hazır. \(p) atınca kolaj tamamlanır.")
        default: return AttributedString("Bugün ikinizden de fotoğraf yok. İlk sen at!")
        }
    }

    func polaroid(_ u: String, rot: Double) -> some View {
        let shot = today?.of(u)
        return VStack(alignment: .leading, spacing: 0) {
            ZStack {
                if let shot, !shot.locked, let url = API.shared.imageURL(shot.url) {
                    AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { Color.paper }
                } else if shot?.locked == true {
                    Color.kraft.overlay(Image(systemName: "lock.fill").font(.system(size: 24)).foregroundStyle(Color.mute))
                } else {
                    Color.paper.overlay(Image(systemName: "camera").font(.system(size: 22)).foregroundStyle(Color(hex: 0xB3A899)))
                }
            }
            .frame(width: 134, height: 118).clipped()
            VStack(alignment: .leading, spacing: 0) {
                Text(m.name(u).uppercased(with: Locale(identifier: "tr_TR"))).font(.pop(10, .heavy)).foregroundStyle(Color.of(u))
                Text(shot?.caption ?? (shot == nil ? (u == m.me ? "Sıra sende" : "Henüz yok") : (shot!.locked ? "Kilitli" : " ")))
                    .font(.pop(11, .semibold)).lineLimit(1)
            }
            .frame(height: 36)
        }
        .padding([.horizontal, .top], 8).background(.white).rotationEffect(.degrees(rot))
        .shadow(color: Color.ink.opacity(0.14), radius: 8, y: 6)
        .onTapGesture { open((today?.all ?? []).first { $0.user == u && $0.kind == "daily" }) }
    }

    // ---- ay ızgarası
    var monthGrid: some View {
        let start = cal.date(from: cal.dateComponents([.year, .month], from: .now))!
        let n = cal.range(of: .day, in: .month, for: start)!.count
        let lead = (cal.component(.weekday, from: start) + 5) % 7
        let byDay = Dictionary(uniqueKeysWithValues: month.map { ($0.day, $0) })
        return LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 7), spacing: 4) {
            ForEach(["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"], id: \.self) { Text($0).font(.pop(10, .bold)).foregroundStyle(Color.mute) }
            ForEach(0..<lead, id: \.self) { _ in Color.clear.frame(height: 44) }
            ForEach(1...n, id: \.self) { d in
                let key = String(format: "%@-%02d", monthKey(start), d)
                miniCollage(byDay[key], day: d)
            }
        }
    }
    func miniCollage(_ p: DayPhotos?, day: Int) -> some View {
        ZStack(alignment: .topLeading) {
            if let p, p.complete {
                HStack(spacing: 0) {
                    ForEach(["asya", "yasin"], id: \.self) { u in
                        AsyncImage(url: API.shared.imageURL(p.of(u)?.url)) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                            .frame(maxWidth: .infinity, maxHeight: .infinity).clipped()
                    }
                }
            } else {
                RoundedRectangle(cornerRadius: 8).strokeBorder(Color(hex: 0xD8CCB8), style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
            }
            Text("\(day)").font(.pop(9, .heavy)).foregroundStyle(p?.complete == true ? .white : Color(hex: 0xB3A899)).padding(3)
                .shadow(color: .black.opacity(p?.complete == true ? 0.6 : 0), radius: 1)
        }
        .frame(height: 44).clipShape(RoundedRectangle(cornerRadius: 8))
        .overlay(alignment: .bottomTrailing) {
            let n = (p?.all ?? []).filter { !$0.locked }.count
            if n > 2 { Text("\(n)").font(.pop(8, .heavy)).foregroundStyle(.white).padding(.horizontal, 4).background(Color.burg, in: Capsule()).padding(2) }
        }
        .contentShape(Rectangle())
        .onTapGesture {
            // o günün bütün fotoğrafları (kilitli olmayanlar)
            guard let p else { return }
            let list = (p.all ?? []).filter { !$0.locked }
            if !list.isEmpty { Sound.tap(); dayViewer = DayViewer(day: p.day, photos: list) }
        }
    }

    // ---- yükleme
    func uploadSheet(_ img: UIImage) -> some View {
        VStack(spacing: 14) {
            Image(uiImage: img).resizable().scaledToFit().frame(maxHeight: 360).clipShape(RoundedRectangle(cornerRadius: 12)).padding(.top, 20)
            TextField("Kısa bir not (isteğe bağlı)", text: $caption).font(.pop(15)).padding(.horizontal, 14).frame(height: 48)
                .background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
            Button {
                uploading = true
                Task {
                    let (data, w, h) = Self.jpeg(img)
                    do { today = try await API.shared.uploadPhoto(jpeg: data, caption: caption, width: w, height: h); caption = "" }
                    catch { m.error = error.localizedDescription }
                    uploading = false; pending = nil
                    await load()
                }
            } label: {
                Text(uploading ? "Gönderiliyor…" : (today?.of(m.me) == nil ? "Günün fotoğrafı yap" : "Anı paylaş")).font(.pop(16, .bold)).frame(maxWidth: .infinity).frame(height: 52)
                    .background(Color.burg, in: Capsule()).foregroundStyle(.white)
            }
            .disabled(uploading)
            Spacer()
        }
        .padding(.horizontal, 20).presentationDetents([.large])
    }

    /// Uzun kenar 1600 px, %80 JPEG
    static func jpeg(_ img: UIImage) -> (Data, Int, Int) {
        let maxSide: CGFloat = 1600
        let s = min(1, maxSide / max(img.size.width, img.size.height))
        let size = CGSize(width: (img.size.width * s).rounded(), height: (img.size.height * s).rounded())
        let fmt = UIGraphicsImageRendererFormat(); fmt.scale = 1
        let out = UIGraphicsImageRenderer(size: size, format: fmt).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
        return (out.jpegData(compressionQuality: 0.8) ?? Data(), Int(size.width), Int(size.height))
    }

    // ---- veri
    func load() async {
        today = try? await API.shared.photosToday()
        if let a = try? await API.shared.album(monthKey(Date())) { month = a.days }
    }
    func monthKey(_ d: Date) -> String { let c = cal.dateComponents([.year, .month], from: d); return String(format: "%04d-%02d", c.year!, c.month!) }
    var prevMonthKey: String { monthKey(cal.date(byAdding: .month, value: -1, to: .now)!) }
    func monthTitle(_ d: Date) -> String { d.formatted(.dateTime.month(.wide).locale(Locale(identifier: "tr_TR"))).capitalized(with: Locale(identifier: "tr_TR")) + " kolajları" }
}

func monthName(_ key: String) -> String {
    let names = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
    let m = Int(key.suffix(2)) ?? 1
    return names[max(0, min(11, m - 1))]
}

/// Kamera (UIImagePickerController sarmalayıcısı)
// CameraPicker artık App/Camera.swift içinde: Yasya'nın kendi kamerası

// MARK: - Aylık albüm

struct AlbumView: View {
    let month: String
    @EnvironmentObject var m: AppModel
    @State private var album: Album?
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("\(monthName(month))'da neler yaptık?").font(.pop(24, .heavy)).foregroundStyle(Color.burg)
                if let a = album {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                        tile("\(a.stats.photos.complete)", "ortak gün", "kolajı tam", .burg)
                        tile("\(a.stats.meetups)", "buluşma", a.stats.newDistricts.isEmpty ? "yeni semt yok" : "\(a.stats.newDistricts.count) yeni semt", .leaf)
                        tile("\(a.stats.films["asya"] ?? 0) · \(a.stats.films["yasin"] ?? 0)", "film", "Asya · Yasin", .brown)
                        tile(stepsText(a), "adım", "ikinizin toplamı", .darkLeaf)
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        row("Yeni damgalar", a.stats.newDistricts.map(\.district).joined(separator: " · "))
                        row("Kulüp filmleri", a.stats.club.isEmpty ? "" : "\(a.stats.club.count) film")
                        row("Ortak izlenen", a.stats.commonFilms.prefix(3).map(\.name).joined(separator: ", "))
                        row("Siparişler", "Asya \(a.stats.orders["asya"] ?? 0) · Yasin \(a.stats.orders["yasin"] ?? 0)")
                        row("Dürtmeler", "Asya \(a.stats.pokes["asya"] ?? 0) · Yasin \(a.stats.pokes["yasin"] ?? 0)")
                    }
                    .padding(14).background(.white, in: RoundedRectangle(cornerRadius: 16))
                    let shots = a.days.flatMap { d in ["asya", "yasin"].compactMap { d.of($0)?.url } }
                    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
                        ForEach(shots, id: \.self) { u in
                            AsyncImage(url: API.shared.imageURL(u)) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                                .frame(height: 110).clipShape(RoundedRectangle(cornerRadius: 10))
                        }
                    }
                } else {
                    ProgressView().frame(maxWidth: .infinity).padding(40)
                }
            }
            .padding(18)
        }
        .background(Color.paper.ignoresSafeArea())
        .task { album = try? await API.shared.album(month) }
    }
    func stepsText(_ a: Album) -> String {
        let t = (a.stats.steps["asya"] ?? 0) + (a.stats.steps["yasin"] ?? 0)
        return t >= 1000 ? "\(t / 1000) bin" : "\(t)"
    }
    func tile(_ n: String, _ t: String, _ s: String, _ c: Color) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(n).font(.pop(24, .heavy)).minimumScaleFactor(0.6).lineLimit(1)
            Text(t).font(.pop(12, .bold))
            Text(s).font(.pop(10)).opacity(0.8)
        }
        .foregroundStyle(.white).padding(12).frame(maxWidth: .infinity, alignment: .leading).background(c, in: RoundedRectangle(cornerRadius: 16))
    }
    @ViewBuilder func row(_ a: String, _ b: String) -> some View {
        if !b.isEmpty { HStack(alignment: .top) { Text(a).font(.pop(12, .bold)).frame(width: 110, alignment: .leading); Text(b).font(.pop(12)) } }
    }
}

// MARK: - Semt pasaportu

struct PassportView: View {
    @EnvironmentObject var m: AppModel
    @State private var p: Passport?
    @State private var manual: Passport.District?
    @State private var note = ""
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 12) {
                    Image(systemName: "globe.europe.africa").font(.system(size: 30)).foregroundStyle(Color.pinkSoft)
                    VStack(alignment: .leading, spacing: 0) {
                        Text("İSTANBUL PASAPORTU").font(.pop(11, .semibold)).tracking(1).foregroundStyle(Color.pinkSoft)
                        Text("\(p?.stamped ?? 0) / \(p?.total ?? 39) ilçe").font(.pop(22, .heavy))
                    }
                    Spacer()
                }
                .foregroundStyle(.white).padding(14).background(Color.burg, in: RoundedRectangle(cornerRadius: 18))
                Bar(value: Double(p?.stamped ?? 0) / Double(max(1, p?.total ?? 39)), color: .burg, track: .kraft, height: 8)
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 5), count: 6), spacing: 6) {
                    ForEach(p?.districts ?? []) { d in stamp(d).onTapGesture { if !d.stamped { manual = d } } }
                }
                Text("İkiniz aynı yerde 20 dakika kalınca o ilçenin damgası kendiliğinden basılır. Eski buluşmaları eklemek için boş damgaya dokun.")
                    .font(.pop(11)).foregroundStyle(Color.mute)
            }
            .padding(18)
        }
        .background(Color.paper.ignoresSafeArea())
        .navigationTitle("Pasaport").navigationBarTitleDisplayMode(.inline)
        .task { p = try? await API.shared.passport() }
        .alert("\(manual?.district ?? "") damgası", isPresented: Binding(get: { manual != nil }, set: { if !$0 { manual = nil } })) {
            TextField("Not (örn. Kuzguncuk)", text: $note)
            Button("Damgala") { if let d = manual { Task { p = try? await API.shared.stamp(d.district, note: note, day: nil); note = "" } } }
            Button("Vazgeç", role: .cancel) {}
        } message: { Text("Burada daha önce buluştunuz mu?") }
    }
    let colors: [Color] = [.leaf, .burg, .brown, .darkLeaf]
    func stamp(_ d: Passport.District) -> some View {
        let c = colors[d.district.unicodeScalars.reduce(0) { $0 + Int($1.value) } % colors.count]
        return ZStack {
            if d.stamped {
                Circle().fill(.white.opacity(0.6))
                Circle().stroke(c, lineWidth: 2.5)
                Circle().inset(by: 4).stroke(c, lineWidth: 1.2)
                VStack(spacing: 0) {
                    Text(d.district).font(.pop(9.5, .heavy)).minimumScaleFactor(0.6).lineLimit(1)
                    Text(d.note ?? shortDate(d.firstDay)).font(.pop(7.5, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                }
                .foregroundStyle(c).padding(5)
            } else {
                Circle().strokeBorder(Color(hex: 0xCDBFAE), style: StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
                Text(d.district).font(.pop(8, .semibold)).foregroundStyle(Color(hex: 0xB3A899)).minimumScaleFactor(0.6).lineLimit(1).padding(4)
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .rotationEffect(.degrees(d.stamped ? Double((d.district.count % 5) * 3 - 6) : 0))
    }
    func shortDate(_ s: String?) -> String {
        guard let s, s.count == 10 else { return "" }
        return "\(s.dropFirst(8)).\(s.dropFirst(5).prefix(2))"
    }
}

// MARK: - Film kulübü

struct ClubView: View {
    @EnvironmentObject var m: AppModel
    @State private var club: Club?
    @State private var picking = false
    @State private var rating: ClubPick?
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                if let c = club {
                    if let cur = c.current {
                        pickCard(cur)
                        HStack(alignment: .top, spacing: 8) { rateCard(cur, "asya"); rateCard(cur, "yasin") }
                        if !cur.of(m.me).rated || cur.revealed {
                            Button { rating = cur } label: {
                                Text(cur.of(m.me).rated ? "Puanımı değiştir" : "Puanını ver").font(.pop(15, .bold)).frame(maxWidth: .infinity).frame(height: 50)
                                    .background(Color.burg, in: Capsule()).foregroundStyle(.white)
                            }
                        }
                    } else {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(c.myTurn ? "Bu hafta seçme sırası sende" : "Bu hafta \(m.name(c.picker)) seçiyor").font(.pop(18, .heavy))
                            Text(c.myTurn ? "Letterboxd'dan bir film seç, \(m.name(m.partner)) izlesin." : "Seçince bildirim gelecek.").font(.pop(13)).foregroundStyle(Color(hex: 0xCDBFAE))
                            if c.myTurn {
                                Button { picking = true } label: {
                                    Text("Film seç").font(.pop(15, .bold)).padding(.horizontal, 22).frame(height: 46).background(Color.burg, in: Capsule())
                                }
                            }
                        }
                        .foregroundStyle(.white).padding(16).frame(maxWidth: .infinity, alignment: .leading).background(Color.ink, in: RoundedRectangle(cornerRadius: 20))
                    }
                    Text(LocalizedStringKey(c.next.picker == m.me ? "Gelecek hafta seçme sırası **sende**" : "Gelecek hafta \(m.name(c.next.picker)) seçecek")).font(.pop(12)).foregroundStyle(Color.mute)
                    if c.myTurn, c.current != nil, c.current?.asya.rated == false, c.current?.yasin.rated == false {
                        Button("Seçimi değiştir") { picking = true }.font(.pop(12, .bold))
                    }
                    NavigationLink { AwardsView() } label: {
                        HStack { Image(systemName: "trophy.fill").foregroundStyle(Color(hex: 0xF2C94C)); Text("Yasya ödülleri").font(.pop(15, .heavy)); Spacer(); Image(systemName: "chevron.right") }
                            .foregroundStyle(.white).padding(14).background(Color.brown, in: RoundedRectangle(cornerRadius: 16))
                    }
                    if !c.history.isEmpty {
                        Text("Geçmiş haftalar").font(.pop(16, .heavy)).padding(.top, 6)
                        ForEach(c.history) { h in historyRow(h) }
                    }
                    LetterboxdHistory()
                } else { ProgressView().frame(maxWidth: .infinity).padding(40) }
            }
            .padding(18)
        }
        .background(Color.paper.ignoresSafeArea())
        .navigationTitle("Film kulübü").navigationBarTitleDisplayMode(.inline)
        .task { await load() }
        .refreshable { await load() }
        .sheet(isPresented: $picking) { ClubPickSheet { await load() } }
        .sheet(item: $rating) { p in ClubRateSheet(pick: p) { await load() } }
    }
    func load() async { club = try? await API.shared.club() }

    func pickCard(_ p: ClubPick) -> some View {
        HStack(alignment: .top, spacing: 14) {
            AsyncImage(url: p.poster_url.flatMap(URL.init(string:))) { $0.resizable().scaledToFill() } placeholder: {
                Color(hex: 0x5B2333).overlay(alignment: .bottomLeading) { Text(p.title.uppercased()).font(.pop(10, .heavy)).padding(6) }
            }
            .frame(width: 92, height: 138).clipShape(RoundedRectangle(cornerRadius: 6)).overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.paper, lineWidth: 3))
            VStack(alignment: .leading, spacing: 3) {
                Text("BU HAFTA · \(m.name(p.picker).uppercased(with: Locale(identifier: "tr_TR"))) SEÇTİ").font(.pop(10, .bold)).tracking(0.8).foregroundStyle(Color.pinkSoft)
                Text(p.title).font(.pop(21, .heavy))
                if let y = p.year { Text(String(y)).font(.pop(12)).foregroundStyle(Color(hex: 0xCDBFAE)) }
                if let n = p.note { Text("“\(n)”").font(.pop(12)).padding(.top, 6) }
            }
            .foregroundStyle(.white)
            Spacer(minLength: 0)
        }
        .padding(14).background(Color.ink, in: RoundedRectangle(cornerRadius: 20))
    }

    func rateCard(_ p: ClubPick, _ u: String) -> some View {
        let r = p.of(u)
        return VStack(alignment: .leading, spacing: 6) {
            Text(m.name(u)).font(.pop(12, .heavy)).foregroundStyle(Color.of(u))
            if !r.rated {
                Text(u == m.me ? "Henüz puan vermedin" : "Henüz izlemedi").font(.pop(12, .semibold)).foregroundStyle(Color.mute)
            } else if r.locked == true {
                Text("Puanını verdi. Sen de ver, ikisi birden açılsın.").font(.pop(12, .bold)).foregroundStyle(Color.mute)
            } else {
                Stars(value: r.rating ?? 0, color: Color.of(u))
                if let rv = r.review, !rv.isEmpty { Text("“\(rv)”").font(.pop(12)) }
                if r.cried == true { Text("ağlattı").font(.pop(10, .bold)).foregroundStyle(Color.burg).padding(.horizontal, 6).background(Color(hex: 0xF4DDE3), in: RoundedRectangle(cornerRadius: 6)) }
            }
        }
        .padding(12).frame(maxWidth: .infinity, alignment: .topLeading)
        .background(.white, in: RoundedRectangle(cornerRadius: 16))
        .overlay(alignment: .top) { UnevenRoundedRectangle(topLeadingRadius: 16, topTrailingRadius: 16).fill(Color.of(u)).frame(height: 5) }
    }

    func historyRow(_ h: ClubPick) -> some View {
        HStack(spacing: 10) {
            AsyncImage(url: h.poster_url.flatMap(URL.init(string:))) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                .frame(width: 40, height: 60).clipShape(RoundedRectangle(cornerRadius: 4))
            VStack(alignment: .leading, spacing: 1) {
                Text(h.title).font(.pop(14, .bold))
                Text("\(m.name(h.picker)) seçti").font(.pop(11)).foregroundStyle(Color.mute)
            }
            Spacer()
            if h.revealed {
                VStack(alignment: .trailing, spacing: 0) {
                    Text("A \(fmt(h.asya.rating)) · Y \(fmt(h.yasin.rating))").font(.pop(12, .bold))
                    if (h.diff ?? 0) >= 2 { Text("tartışmalı").font(.pop(10, .bold)).foregroundStyle(Color.burg) }
                }
            } else { Text("puan bekleniyor").font(.pop(11)).foregroundStyle(Color.mute) }
        }
        .padding(10).background(.white, in: RoundedRectangle(cornerRadius: 14))
    }
}

func fmt(_ v: Double?) -> String { v.map { String(format: $0.truncatingRemainder(dividingBy: 1) == 0 ? "%.0f" : "%.1f", $0).replacingOccurrences(of: ".", with: ",") } ?? "–" }

struct Stars: View {
    var value: Double; var color: Color; var size: CGFloat = 16
    var body: some View {
        HStack(spacing: 1) {
            ForEach(0..<5, id: \.self) { i in
                Image(systemName: value >= Double(i) + 1 ? "star.fill" : value >= Double(i) + 0.5 ? "star.leadinghalf.filled" : "star")
                    .font(.system(size: size)).foregroundStyle(value > Double(i) ? color : Color(hex: 0xE6DDCC))
            }
            Text(fmt(value)).font(.pop(size - 1, .heavy)).padding(.leading, 4)
        }
    }
}

struct ClubPickSheet: View {
    var done: () async -> Void
    @Environment(\.dismiss) var dismiss
    @EnvironmentObject var m: AppModel
    @State private var q = ""
    @State private var hits: [ClubSearchHit] = []
    @State private var chosen: ClubSearchHit?
    @State private var note = ""
    var body: some View {
        NavigationStack {
            List {
                if let c = chosen {
                    Section("Seçtiğin film") {
                        Text(c.name).font(.pop(15, .bold))
                        TextField("Neden bu film? (isteğe bağlı)", text: $note)
                    }
                }
                Section {
                    ForEach(hits) { h in
                        Button { chosen = h } label: {
                            HStack(spacing: 10) {
                                AsyncImage(url: h.poster_url.flatMap(URL.init(string:))) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                                    .frame(width: 34, height: 51).clipShape(RoundedRectangle(cornerRadius: 3))
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(h.name).font(.pop(14, .semibold)).foregroundStyle(Color.ink)
                                    Text(tag(h)).font(.pop(11)).foregroundStyle(Color.mute)
                                }
                                Spacer()
                                if chosen == h { Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.leaf) }
                            }
                        }
                    }
                }
            }
            .searchable(text: $q, placement: .navigationBarDrawer(displayMode: .always), prompt: "Film ara")
            .task(id: q) {
                try? await Task.sleep(for: .milliseconds(300))
                hits = (try? await API.shared.clubSearch(q)) ?? []
            }
            .navigationTitle("Haftanın filmi")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Vazgeç") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Seç") {
                        Task {
                            do { try await API.shared.clubPick(slug: chosen?.slug, title: chosen == nil ? q : nil, note: note); await done(); dismiss() }
                            catch { m.error = error.localizedDescription }
                        }
                    }
                    .disabled(chosen == nil && q.count < 2)
                }
            }
        }
    }
    func tag(_ h: ClubSearchHit) -> String {
        var t: [String] = []
        if let y = h.year { t.append(String(y)) }
        if h.watchlist?.contains(m.partner) == true { t.append("\(m.name(m.partner))'nın watchlist'inde") }
        if h.seen?.contains(m.partner) == true { t.append("\(m.name(m.partner)) izlemiş") }
        return t.joined(separator: " · ")
    }
}

struct ClubRateSheet: View {
    let pick: ClubPick
    var done: () async -> Void
    @Environment(\.dismiss) var dismiss
    @EnvironmentObject var m: AppModel
    @State private var value: Double = 3
    @State private var review = ""
    @State private var cried = false
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text(pick.title).font(.pop(22, .heavy)).padding(.top, 24)
            Stars(value: value, color: .burg, size: 30).frame(maxWidth: .infinity)
            Slider(value: $value, in: 0.5...5, step: 0.5).tint(.burg)
            TextField("Kısa yorum (280 karakter)", text: $review, axis: .vertical).lineLimit(3...5).font(.pop(15))
                .padding(12).background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
            Toggle(isOn: $cried) { Text("Ağlattı").font(.pop(15, .semibold)) }.tint(.burg)
            Text("\(m.name(m.partner)) da puanını verince ikiniz birden görürsünüz.").font(.pop(12)).foregroundStyle(Color.mute)
            Button {
                Task {
                    do { try await API.shared.clubRate(pick.id, rating: value, review: review, cried: cried); await done(); dismiss() }
                    catch { m.error = error.localizedDescription }
                }
            } label: {
                Text("Kaydet").font(.pop(16, .bold)).frame(maxWidth: .infinity).frame(height: 52).background(Color.burg, in: Capsule()).foregroundStyle(.white)
            }
            Spacer()
        }
        .padding(.horizontal, 20)
        .onAppear {
            let r = pick.of(m.me)
            if r.rated, let v = r.rating { value = v; review = r.review ?? ""; cried = r.cried ?? false }
        }
        .presentationDetents([.large])
    }
}

struct AwardsView: View {
    @EnvironmentObject var m: AppModel
    @State private var a: Awards?
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("Yasya ödülleri \(a?.year ?? "")").font(.pop(24, .heavy)).foregroundStyle(Color.burg)
                if let a {
                    if a.count == 0 {
                        Text("Kulüp ödülleri ilk puanlarla başlayacak. O zamana kadar Letterboxd geçmişinizden:").font(.pop(13)).foregroundStyle(Color.mute)
                        LetterboxdHistory()
                    }
                    award("En çok ağlatan", a.awards.enCokAglatan, .burg)
                    award("En çok tartışılan", a.awards.enCokTartisilan, .brown)
                    award("En iyi seçim", a.awards.enIyiSecim, .leaf)
                    award("En kötü seçim", a.awards.enKotuSecim, .ink)
                    if let c = a.comert { Text("Daha cömert puan veren: **\(m.name(c))**").font(.pop(14)) }
                    ForEach(["asya", "yasin"], id: \.self) { u in
                        if let p = a.people[u] {
                            Text("\(m.name(u)): \(p.picks) seçim, seçimlerinin ortalaması \(fmt(p.pickAvg)), verdiği ortalama \(fmt(p.meanGiven)), \(p.cried) kez ağladı")
                                .font(.pop(12)).foregroundStyle(Color.mute)
                        }
                    }
                }
            }
            .padding(18)
        }
        .background(Color.paper.ignoresSafeArea())
        .task { a = try? await API.shared.awards(String(Config.istanbul.component(.year, from: .now))) }
    }
    @ViewBuilder func award(_ t: String, _ c: Awards.Card?, _ col: Color) -> some View {
        if let c {
            HStack(spacing: 12) {
                AsyncImage(url: c.poster_url.flatMap(URL.init(string:))) { $0.resizable().scaledToFill() } placeholder: { Color.white.opacity(0.2) }
                    .frame(width: 52, height: 78).clipShape(RoundedRectangle(cornerRadius: 5))
                VStack(alignment: .leading, spacing: 2) {
                    Label(t, systemImage: "trophy.fill").font(.pop(11, .bold)).foregroundStyle(Color(hex: 0xF2C94C))
                    Text(c.title).font(.pop(17, .heavy))
                    Text("Asya \(fmt(c.asya)) · Yasin \(fmt(c.yasin)) · \(m.name(c.picker)) seçmişti").font(.pop(11))
                }
                .foregroundStyle(.white)
                Spacer()
            }
            .padding(12).background(col, in: RoundedRectangle(cornerRadius: 16))
        }
    }
}


// MARK: - Letterboxd geçmişinden istatistikler

struct LetterboxdHistory: View {
    @EnvironmentObject var m: AppModel
    @State private var h: ClubHistory?
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let h {
                Text("Letterboxd geçmişimiz").font(.pop(18, .heavy)).padding(.top, 8)
                HStack(spacing: 8) {
                    stat("\(h.commonCount)", "ortak film")
                    stat("\(h.togetherCount)", "aynı gün izlenen")
                    stat(h.agreement.map { "%\($0)" } ?? "–", "puan uyumu")
                }
                if h.togetherMinutes > 0 || h.sameRating > 0 {
                    Text("Birlikte \(h.togetherMinutes / 60) saat \(h.togetherMinutes % 60) dk film izlediniz · \(h.sameRating) filme aynı puanı verdiniz")
                        .font(.pop(12)).foregroundStyle(Color.mute)
                }
                HStack(alignment: .top, spacing: 8) { person("asya", h); person("yasin", h) }
                if let g = h.generous {
                    Text("Puanı daha cömert veren: \(m.name(g))").font(.pop(13, .bold)).foregroundStyle(Color.burg)
                }
                if !h.together.isEmpty { strip("Aynı gün izlediklerimiz", h.together) }
                if !h.bothLoved.isEmpty { strip("İkimiz de bayıldık", h.bothLoved) }
                if !h.fights.isEmpty { strip("Anlaşamadıklarımız", h.fights) }
            } else { ProgressView().frame(maxWidth: .infinity).padding(20) }
        }
        .task { h = try? await API.shared.clubHistory() }
    }
    func stat(_ v: String, _ t: String) -> some View {
        VStack(spacing: 0) {
            Text(v).font(.pop(24, .heavy)).foregroundStyle(Color.burg).minimumScaleFactor(0.6).lineLimit(1)
            Text(t).font(.pop(11, .semibold)).foregroundStyle(Color.mute).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity).padding(.vertical, 12).background(.white, in: RoundedRectangle(cornerRadius: 16))
    }
    func person(_ u: String, _ h: ClubHistory) -> some View {
        let p = h.per[u]
        return VStack(alignment: .leading, spacing: 3) {
            Text(m.name(u)).font(.pop(15, .heavy)).foregroundStyle(u == "asya" ? Color.burg : Color.leaf)
            Text("\(p?.films ?? 0) film · ort. \(fmt(p?.avg))").font(.pop(12, .semibold))
            Text("2026'da \(p?.year ?? 0) günlük kaydı").font(.pop(11)).foregroundStyle(Color.mute)
            Text("\(p?.fives ?? 0) tam puan · \(p?.liked ?? 0) kalp").font(.pop(11)).foregroundStyle(Color.mute)
            if let d = p?.director { Text("En çok: \(d.name) (\(d.n))").font(.pop(11)).foregroundStyle(Color.mute).lineLimit(2) }
        }
        .padding(12).frame(maxWidth: .infinity, alignment: .leading).background(.white, in: RoundedRectangle(cornerRadius: 16))
    }
    func strip(_ title: String, _ films: [HistoryFilm]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.pop(15, .heavy))
            ScrollView(.horizontal) {
                HStack(alignment: .top, spacing: 10) {
                    ForEach(films) { f in
                        VStack(alignment: .leading, spacing: 3) {
                            AsyncImage(url: f.poster_url.flatMap(URL.init(string:))) { $0.resizable().scaledToFill() } placeholder: { Color.kraft }
                                .frame(width: 84, height: 124).clipShape(RoundedRectangle(cornerRadius: 6))
                            Text(f.name).font(.pop(11, .bold)).lineLimit(2).frame(width: 84, alignment: .leading)
                            Text("A \(fmt(f.asya)) · Y \(fmt(f.yasin))").font(.pop(10, .semibold)).foregroundStyle(Color.mute)
                        }
                    }
                }
            }
            .scrollIndicators(.hidden)
        }
    }
}
