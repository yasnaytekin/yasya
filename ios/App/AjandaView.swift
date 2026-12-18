import SwiftUI

struct AgendaItem: Identifiable, Hashable {
    enum Kind { case exam, special }
    var id: String
    var day: Date
    var time: String
    var who: String       // asya | yasin | ortak
    var short: String
    var title: String
    var kind: Kind
    var examId: Int?
}

struct AjandaView: View {
    @EnvironmentObject var m: AppModel
    @State private var exams: [Exam] = []
    @State private var month = Config.istanbul.date(from: Config.istanbul.dateComponents([.year, .month], from: .now))!
    @State private var selected: DayBox?
    @State private var adding = false
    private let cal = Config.istanbul

    struct DayBox: Identifiable { var id: Date { date }; let date: Date }

    var body: some View {
        Screen(title: "Ajanda") {
            countdown
            HStack {
                Text(month.formatted(Date.FormatStyle(locale: Locale(identifier: "tr_TR"), calendar: cal, timeZone: cal.timeZone).month(.wide).year()).capitalized(with: Locale(identifier: "tr_TR")))
                    .font(.pop(18, .heavy))
                Spacer()
                arrow("chevron.left", -1); arrow("chevron.right", 1)
                Button { adding = true } label: {
                    Image(systemName: "plus").font(.system(size: 16, weight: .bold)).foregroundStyle(.white).frame(width: 36, height: 36).background(Color.burg, in: Circle())
                }
            }
            grid
            HStack(spacing: 14) {
                legend("Asya", .burg); legend("Yasin", .leaf); legend("Birlikte", .brown)
                Text("· güne dokun").font(.pop(11, .semibold)).foregroundStyle(Color.mute)
            }
            .frame(maxWidth: .infinity)
        }
        .task { await load() }
        .sheet(item: $selected) { d in DaySheet(date: d.date, items: items(on: d.date), onDelete: { id in
            Task { try? await API.shared.deleteExam(id); await load(); selected = nil }
        }).presentationDetents([.medium, .large]) }
        .sheet(isPresented: $adding) { AddExamSheet { await load() } }
    }

    // ---- veri
    func load() async { exams = (try? await API.shared.exams()) ?? exams }

    var allItems: [AgendaItem] {
        var list: [AgendaItem] = exams.compactMap { e in
            guard let d = e.date else { return nil }
            let short = String(e.title.split(separator: "·").first ?? Substring(e.title)).trimmingCharacters(in: .whitespaces)
            return AgendaItem(id: "e\(e.id)", day: d, time: d.formatted(.dateTime.hour().minute().locale(Locale(identifier: "tr_TR"))),
                              who: e.user, short: short, title: e.title, kind: .exam, examId: e.id)
        }
        // özel günler: her ayın 21'i ay dönümü, 31 Aralık yılbaşı, 1 Ağustos tanışma
        for off in -1...12 {
            guard let mStart = cal.date(byAdding: .month, value: off, to: month) else { continue }
            var c = cal.dateComponents([.year, .month], from: mStart); c.day = 21
            if let d = cal.date(from: c), d > Config.together {
                let n = (cal.dateComponents([.month], from: Config.together, to: d).month ?? 0)
                list.append(AgendaItem(id: "ay\(n)", day: d, time: "Tüm gün", who: "ortak", short: "\(n). ay", title: "\(n). ay dönümü", kind: .special))
            }
            if c.month == 12 { c.day = 31; if let d = cal.date(from: c) { list.append(AgendaItem(id: "yb\(c.year!)", day: d, time: "Akşam", who: "ortak", short: "Yılbaşı", title: "Yılbaşı", kind: .special)) } }
            if c.month == 8 { c.day = 1; if let d = cal.date(from: c), d > Config.met { list.append(AgendaItem(id: "tn\(c.year!)", day: d, time: "Tüm gün", who: "ortak", short: "Tanışma", title: "Tanışma yıl dönümü", kind: .special)) } }
        }
        return list.sorted { $0.day < $1.day }
    }
    func items(on d: Date) -> [AgendaItem] { allItems.filter { cal.isDate($0.day, inSameDayAs: d) } }

    // ---- görünüm parçaları
    var countdown: some View {
        let next = allItems.first { $0.kind == .exam && $0.day > .now }
        return HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 2) {
                SectionLabel(text: "Sıradaki sınav", color: Color(hex: 0xCFE0C8))
                if let n = next {
                    let days = cal.dateComponents([.day], from: cal.startOfDay(for: .now), to: cal.startOfDay(for: n.day)).day ?? 0
                    HStack(alignment: .firstTextBaseline, spacing: 6) {
                        Text(days == 0 ? "Bugün" : "\(days)").font(.pop(days == 0 ? 30 : 38, .heavy)).foregroundStyle(Color.pinkSoft)
                        if days > 0 { Text("gün sonra").font(.pop(14, .bold)) }
                    }
                    Text("\(m.name(n.who)) · \(n.title) · \(n.time)").font(.pop(11)).foregroundStyle(Color(hex: 0xCFE0C8)).lineLimit(1)
                } else {
                    Text("Yaklaşan sınav yok").font(.pop(18, .bold))
                }
            }
            Spacer()
            CatImage(key: "\(next?.who ?? m.me)-film", height: 80)
        }
        .foregroundStyle(.white).padding(14).background(Color.darkLeaf, in: RoundedRectangle(cornerRadius: 18))
    }

    var grid: some View {
        let days = monthDays()
        return VStack(spacing: 3) {
            HStack(spacing: 3) {
                ForEach(["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"], id: \.self) { Text($0).font(.pop(10, .bold)).foregroundStyle(Color.mute).frame(maxWidth: .infinity) }
            }
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 3), count: 7), spacing: 3) {
                ForEach(Array(days.enumerated()), id: \.offset) { _, d in
                    if let d { dayCell(d) } else { Color.clear.frame(height: 62) }
                }
            }
        }
    }

    func dayCell(_ d: Date) -> some View {
        let its = items(on: d)
        let isToday = cal.isDateInToday(d)
        let past = d < cal.startOfDay(for: .now)
        return Button { if !its.isEmpty { selected = DayBox(date: d) } } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text("\(cal.component(.day, from: d))").font(.pop(11, .bold))
                    .foregroundStyle(isToday ? .white : (past ? Color(hex: 0xB3A899) : Color.ink))
                    .frame(width: 18, height: 18).background(isToday ? Color.ink : .clear, in: Circle())
                ForEach(its.prefix(2)) { i in
                    Text(i.short).font(.pop(8.5, .bold)).lineLimit(1).padding(.horizontal, 3).frame(maxWidth: .infinity, alignment: .leading)
                        .foregroundStyle(color(i.who)).background(soft(i.who), in: RoundedRectangle(cornerRadius: 4))
                }
                if its.count > 2 { Text("+\(its.count - 2)").font(.pop(8, .bold)).foregroundStyle(Color.mute) }
                Spacer(minLength: 0)
            }
            .padding(3).frame(maxWidth: .infinity, minHeight: 62, maxHeight: 62, alignment: .topLeading)
            .background(past ? Color.clear : .white, in: RoundedRectangle(cornerRadius: 9))
        }
        .buttonStyle(.plain)
    }

    func monthDays() -> [Date?] {
        guard let range = cal.range(of: .day, in: .month, for: month) else { return [] }
        let wd = cal.component(.weekday, from: month)     // 1 = Pazar
        let lead = (wd + 5) % 7                             // Pazartesi başlangıç
        return Array(repeating: nil, count: lead) + range.compactMap { cal.date(byAdding: .day, value: $0 - 1, to: month) }
    }
    func arrow(_ icon: String, _ dir: Int) -> some View {
        Button { month = cal.date(byAdding: .month, value: dir, to: month) ?? month } label: {
            Image(systemName: icon).font(.system(size: 13, weight: .bold)).foregroundStyle(Color.ink).frame(width: 32, height: 32)
                .background(.white, in: Circle()).overlay(Circle().stroke(Color(hex: 0xDCD2C1), lineWidth: 1.5))
        }
    }
    func legend(_ t: String, _ c: Color) -> some View { HStack(spacing: 5) { Circle().fill(c).frame(width: 8, height: 8); Text(t).font(.pop(11, .semibold)).foregroundStyle(Color.mute) } }
}

func color(_ who: String) -> Color { who == "asya" ? .burg : who == "yasin" ? .leaf : .brown }
func soft(_ who: String) -> Color { who == "asya" ? Color(hex: 0xF4DDE3) : who == "yasin" ? Color(hex: 0xDDEBD8) : Color(hex: 0xEEDFCB) }

struct DaySheet: View {
    let date: Date
    let items: [AgendaItem]
    var onDelete: (Int) -> Void
    @EnvironmentObject var m: AppModel
    @State private var confirm: Int?
    var body: some View {
        content
            .alert("Silinsin mi?", isPresented: Binding(get: { confirm != nil }, set: { if !$0 { confirm = nil } })) {
                Button("Sil", role: .destructive) { if let c = confirm { onDelete(c) }; confirm = nil }
                Button("Vazgeç", role: .cancel) { confirm = nil }
            } message: { Text("İkinizin ajandasından da kalkar.") }
    }
    var content: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(date.formatted(.dateTime.day().month(.wide).locale(Locale(identifier: "tr_TR")))).font(.pop(24, .heavy)).padding(.top, 22)
            Text("\(date.formatted(.dateTime.weekday(.wide).locale(Locale(identifier: "tr_TR"))).capitalized) · \(items.count) etkinlik").font(.pop(12)).foregroundStyle(Color.mute)
            ForEach(items) { i in
                HStack(spacing: 10) {
                    Text(i.time).font(.pop(13, .heavy)).frame(width: 52, alignment: .leading)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(i.title).font(.pop(14, .bold))
                        Text(i.who == "ortak" ? "Birlikte" : m.name(i.who)).font(.pop(11)).foregroundStyle(Color.mute)
                    }
                    Spacer()
                    if i.kind == .exam {
                        Text("SINAV").font(.pop(10, .bold)).foregroundStyle(Color.burg).padding(.horizontal, 6).padding(.vertical, 1)
                            .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.burg, lineWidth: 1.5)).rotationEffect(.degrees(-4))
                    } else { Image(systemName: "heart.fill").foregroundStyle(Color.burg) }
                    if let id = i.examId {
                        Button { confirm = id } label: {
                            Image(systemName: "trash").font(.system(size: 14, weight: .semibold)).foregroundStyle(Color.burg)
                                .frame(width: 34, height: 34).background(.white, in: Circle())
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(10).background(Color.paper, in: RoundedRectangle(cornerRadius: 12))
                .overlay(alignment: .leading) { RoundedRectangle(cornerRadius: 3).fill(color(i.who)).frame(width: 5) }
                .contextMenu { if let id = i.examId { Button("Sil", role: .destructive) { onDelete(id) } } }
            }
            if let exam = items.first(where: { $0.kind == .exam && $0.who != m.me }) {
                Button { m.run { try await API.shared.poke(.durt) } } label: {
                    Text("\(m.dative(exam.who)) bol şans dürtüsü gönder").font(.pop(14, .bold)).frame(maxWidth: .infinity).frame(height: 46)
                        .background(Color.leaf, in: Capsule()).foregroundStyle(.white)
                }
            }
            Spacer()
        }
        .padding(.horizontal, 18).background(Color.white)
    }
}

struct AddExamSheet: View {
    var done: () async -> Void
    @Environment(\.dismiss) var dismiss
    @EnvironmentObject var m: AppModel
    @State private var title = ""
    @State private var at = Date()
    var body: some View {
        NavigationStack {
            Form {
                TextField("Ders · salon (örn. Micro · M2)", text: $title)
                DatePicker("Tarih ve saat", selection: $at).environment(\.locale, Locale(identifier: "tr_TR"))
            }
            .navigationTitle("Sınav ekle")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Vazgeç") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Kaydet") { Task { try? await API.shared.addExam(title: title, at: at); await done(); dismiss() } }.disabled(title.isEmpty)
                }
            }
        }
    }
}
