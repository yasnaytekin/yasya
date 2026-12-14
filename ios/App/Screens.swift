import SwiftUI
import MapKit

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
    @EnvironmentObject var m: AppModel
    var body: some View {
        let _ = m.imageVersion   // resimler yenilenince yeniden çiz
        if let img = CatRenderer.shared.image(key) {
            Image(uiImage: img).resizable().scaledToFit().frame(height: height)
        } else {
            Image(systemName: "cat.fill").resizable().scaledToFit().frame(height: height * 0.6).foregroundStyle(Color.brown).frame(height: height)
        }
    }
}

// MARK: - Mısır

// MARK: - Filmler

struct FilmView: View {
    @EnvironmentObject var m: AppModel
    var go: (Route) -> Void = { _ in }
    @State private var tonight: Film?
    var body: some View {
        Screen(title: "Filmler") {
            Button { go(.kulup) } label: {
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

/// Simge + yazı, aralarında az boşluk
struct TightLabel: LabelStyle {
    var tint: Color = .ink
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: 5) { configuration.icon.foregroundStyle(tint).font(.system(size: 12, weight: .bold)); configuration.title }
    }
}
