import SwiftUI
import UIKit
import ImageIO

let reactEmoji: [(String, String)] = [("kalp", "❤️"), ("ask", "😍"), ("gul", "😂"), ("duygu", "🥹"), ("ates", "🔥"), ("opucuk", "😘")]
let reactGifs: [(String, String)] = [("kalp", "Kalp"), ("saril", "Sarıl"), ("opucuk", "Öpücük"), ("selam", "Selam"), ("zipla", "Zıpla"), ("gul", "Kahkaha"), ("duygulandim", "Duygulandım"), ("sok", "Şok")]

/// Fotoğraf görüntüleyici: arkada fotoğrafın bulanık hali, ortada polaroid ve el yazısı not,
/// altta emoji ve kedili GIF tepkileri. Sağa sola kaydırınca günün diğer fotoğrafları.
struct PhotoViewer: View {
    @EnvironmentObject var m: AppModel
    @Environment(\.dismiss) var dismiss
    @State var photos: [DayPhotos.Moment]
    @State var index: Int
    var day: String
    var onChange: () async -> Void = {}
    @State private var gifOpen = false

    var current: DayPhotos.Moment? { photos.indices.contains(index) ? photos[index] : nil }

    var body: some View {
        GeometryReader { geo in
            VStack(spacing: 10) {
                // üst çubuk: kapat her zaman görünür
                HStack {
                    circle("xmark") { dismiss() }
                    Spacer()
                    if photos.count > 1 { Text("\(index + 1) / \(photos.count)").font(.pop(13, .bold)).foregroundStyle(.white.opacity(0.85)) }
                    Spacer()
                    if let p = current, p.user == m.me { circle("trash") { delete(p) } } else { Color.clear.frame(width: 44, height: 44) }
                }
                .padding(.horizontal, 16)
                TabView(selection: $index) {
                    ForEach(Array(photos.enumerated()), id: \.element.uid) { i, p in
                        GeometryReader { g in
                            polaroid(p, tilt: i % 2 == 0 ? -2 : 1.6, box: g.size)
                                .frame(width: g.size.width, height: g.size.height)
                        }
                        .tag(i)
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                if let p = current { reactionBar(p).frame(width: geo.size.width) }
            }
            .padding(.top, 6).padding(.bottom, 10)
            .frame(width: geo.size.width, height: geo.size.height)
        }
        // arka plan: fotoğrafın bulanık hali (arka planda; düzeni büyütmez)
        .background {
            ZStack {
                Color(hex: 0x1C1714)
                if let p = current {
                    Color.clear.overlay {
                        AsyncImage(url: API.shared.imageURL(p.url)) { $0.resizable().scaledToFill() } placeholder: { Color.clear }
                    }
                    .clipped().blur(radius: 40).opacity(0.9)
                    .animation(.easeInOut, value: index)
                }
                LinearGradient(colors: [Color(hex: 0x1C1714).opacity(0.75), Color(hex: 0x1C1714).opacity(0.5), Color(hex: 0x1C1714).opacity(0.92)], startPoint: .top, endPoint: .bottom)
            }
            .ignoresSafeArea()
        }
        .overlay { if gifOpen, let p = current { gifSheet(p) } }
    }

    func circle(_ icon: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).font(.system(size: 15, weight: .bold)).foregroundStyle(.white).frame(width: 44, height: 44).background(.white.opacity(0.16), in: Circle())
        }
    }

    /// Polaroid, verilen alana sığacak şekilde ölçülür (taşmaz, yarısı kesilmez)
    func polaroid(_ p: DayPhotos.Moment, tilt: Double, box: CGSize) -> some View {
        let rs = p.reactions ?? []
        let ratio = CGFloat(max(0.56, min(1.4, Double(p.width ?? 3) / Double(max(1, p.height ?? 4)))))
        let hasCaption = !(p.caption ?? "").isEmpty
        let footer: CGFloat = hasCaption ? 66 : 40
        let maxW = max(120, box.width - 56 - 24), maxH = max(120, box.height - 40 - footer - 24)
        let w = min(maxW, maxH * ratio), h = w / ratio
        return VStack(alignment: .leading, spacing: 8) {
            Color.kraft
                .overlay { AsyncImage(url: API.shared.imageURL(p.url)) { $0.resizable().scaledToFill() } placeholder: { ProgressView() } }
                .frame(width: w, height: h).clipped()
            HStack(alignment: .bottom, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    if hasCaption { Text(p.caption ?? "").font(.pop(16, .semibold).italic()).foregroundStyle(Color.ink).lineLimit(2) }
                    HStack(spacing: 5) {
                        Circle().fill(Color.of(p.user)).frame(width: 7, height: 7)
                        Text("\(m.name(p.user)) · \(timeOfISO(p.at))").font(.pop(12, .semibold)).foregroundStyle(Color.mute)
                    }
                }
                Spacer(minLength: 0)
                HStack(spacing: -6) {
                    ForEach(Array(rs.filter { $0.e != nil }.suffix(4).enumerated()), id: \.offset) { _, r in
                        Text(r.e ?? "").font(.system(size: 14)).frame(width: 28, height: 28).background(.white, in: Circle())
                            .overlay(Circle().stroke(Color.of(r.user), lineWidth: 2))
                    }
                }
            }
            .frame(width: w)
            .padding(.horizontal, 2)
        }
        .padding(12)
        .background(Color(hex: 0xFBF8F1))
        .shadow(color: .black.opacity(0.35), radius: 18, y: 10)
        .overlay(alignment: .bottomTrailing) { gifSticker(rs.filter { $0.gifUrl != nil }.last, right: true) }
        .overlay(alignment: .bottomLeading) { let g = rs.filter { $0.gifUrl != nil }; gifSticker(g.count > 1 ? g[g.count - 2] : nil, right: false) }
        .rotationEffect(.degrees(tilt))
    }

    @ViewBuilder func gifSticker(_ r: DayPhotos.Reaction?, right: Bool) -> some View {
        if let r, let u = r.gifUrl {
            GIFView(path: u).frame(width: 84, height: 84)
                .background(Color(hex: 0xFBF8F1)).clipShape(RoundedRectangle(cornerRadius: 16))
                .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.of(r.user), lineWidth: 3))
                .rotationEffect(.degrees(right ? 8 : -8)).offset(x: right ? 12 : -12, y: 14)
                .modifier(Bob())
                .allowsHitTesting(false)
        }
    }

    func reactionBar(_ p: DayPhotos.Moment) -> some View {
        let rs = p.reactions ?? []
        let mine = Set(rs.filter { $0.user == m.me }.compactMap(\.emoji))
        return ScrollView(.horizontal) {
            HStack(spacing: 8) {
                ForEach(reactEmoji, id: \.0) { k, e in
                    let n = rs.filter { $0.emoji == k }.count
                    Button { react(p, emoji: k) } label: {
                        HStack(spacing: 4) {
                            Text(e).font(.system(size: 20))
                            if n > 0 { Text("\(n)").font(.pop(13, .bold)).foregroundStyle(mine.contains(k) ? Color.burg : .white) }
                        }
                        .padding(.horizontal, 12).frame(height: 44)
                        .background(mine.contains(k) ? Color(hex: 0xF4DDE3) : Color.white.opacity(0.14), in: Capsule())
                    }
                    .buttonStyle(.plain)
                }
                Button { gifOpen = true } label: {
                    Label("GIF", systemImage: "pawprint.fill").font(.pop(14, .heavy)).foregroundStyle(.white)
                        .padding(.horizontal, 14).frame(height: 44).background(Color.burg, in: Capsule())
                }
                .buttonStyle(.plain)
            }
            .padding(.horizontal, 16)
        }
        .scrollIndicators(.hidden)
    }

    func gifSheet(_ p: DayPhotos.Moment) -> some View {
        ZStack(alignment: .bottom) {
            Color.black.opacity(0.5).ignoresSafeArea().onTapGesture { gifOpen = false }
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    VStack(alignment: .leading, spacing: 1) {
                        Text("Kedinle tepki ver").font(.pop(18, .heavy)).foregroundStyle(Color.ink)
                        Text("Sağa kaydır, birine dokun · \(m.name(p.user)) bildirimle görecek").font(.pop(11)).foregroundStyle(Color.mute)
                    }
                    Spacer()
                    Button { gifOpen = false } label: { Image(systemName: "xmark").font(.system(size: 13, weight: .bold)).foregroundStyle(Color.mute).frame(width: 34, height: 34).background(Color.kraft, in: Circle()) }
                }
                .padding(.horizontal, 16)
                ScrollView(.horizontal) {
                    HStack(spacing: 10) {
                        ForEach(reactGifs, id: \.0) { k, ad in
                            Button { gifOpen = false; react(p, gif: k) } label: {
                                VStack(spacing: 2) {
                                    GIFView(path: "/gifs/\(m.me)-\(k).gif").frame(width: 120, height: 120)
                                    Text(ad).font(.pop(12, .bold)).foregroundStyle(Color.ink).lineLimit(1).padding(.bottom, 8)
                                }
                                .frame(width: 128)
                                .background(.white, in: RoundedRectangle(cornerRadius: 16))
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.horizontal, 16)
                }
                .scrollIndicators(.hidden)
            }
            .padding(.top, 16).padding(.bottom, 26)
            .background(Color.paper, in: UnevenRoundedRectangle(topLeadingRadius: 26, topTrailingRadius: 26))
        }
        .ignoresSafeArea(edges: .bottom)
    }

    func react(_ p: DayPhotos.Moment, emoji: String? = nil, gif: String? = nil) {
        Task {
            do {
                let r = try await API.shared.react(p, emoji: emoji, gif: gif)
                if let i = photos.firstIndex(where: { $0.uid == p.uid }) { photos[i].reactions = r.reactions }
                if r.added { Sound.pop() } else { Sound.tap() }
                await onChange()
            } catch { m.error = error.localizedDescription }
        }
    }

    func delete(_ p: DayPhotos.Moment) {
        let d = day
        m.run(done: "Fotoğraf silindi") {
            try await API.shared.deleteMoment(p, day: d)
            await MainActor.run {
                photos.removeAll { $0.uid == p.uid }
                if photos.isEmpty { dismiss() } else { index = min(index, photos.count - 1) }
            }
            await onChange()
        }
    }
}

struct Bob: ViewModifier {
    @State private var up = false
    func body(content: Content) -> some View {
        content.offset(y: up ? -3 : 3)
            .onAppear { withAnimation(.easeInOut(duration: 1.4).repeatForever(autoreverses: true)) { up = true } }
    }
}

func timeOfISO(_ s: String) -> String {
    let f = ISO8601DateFormatter(); f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    guard let d = f.date(from: s) ?? ISO8601DateFormatter().date(from: s) else { return "" }
    return d.formatted(.dateTime.hour().minute().locale(Locale(identifier: "tr_TR")))
}

/// Hareketli GIF (sunucudaki kedili tepkiler); önbellekli
struct GIFView: UIViewRepresentable {
    var path: String
    static var cache: [String: UIImage] = [:]
    func makeUIView(context: Context) -> UIImageView {
        let v = UIImageView(); v.contentMode = .scaleAspectFit; v.clipsToBounds = true
        v.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        v.setContentCompressionResistancePriority(.defaultLow, for: .vertical)
        return v
    }
    func updateUIView(_ v: UIImageView, context: Context) {
        if let img = Self.cache[path] { v.image = img; return }
        guard let url = API.shared.imageURL(path) else { return }
        let key = path
        Task {
            guard let (data, _) = try? await URLSession.shared.data(from: url), let img = Self.animated(data) else { return }
            await MainActor.run { Self.cache[key] = img; v.image = img }
        }
    }
    static func animated(_ data: Data) -> UIImage? {
        guard let src = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        let n = CGImageSourceGetCount(src)
        var frames: [UIImage] = []; var total = 0.0
        for i in 0..<n {
            guard let cg = CGImageSourceCreateImageAtIndex(src, i, nil) else { continue }
            let props = CGImageSourceCopyPropertiesAtIndex(src, i, nil) as? [CFString: Any]
            let gif = props?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
            let d = (gif?[kCGImagePropertyGIFUnclampedDelayTime] as? Double) ?? (gif?[kCGImagePropertyGIFDelayTime] as? Double) ?? 0.07
            total += d > 0.01 ? d : 0.07
            frames.append(UIImage(cgImage: cg))
        }
        return frames.isEmpty ? nil : UIImage.animatedImage(with: frames, duration: total)
    }
}
