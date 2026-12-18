import SwiftUI

/// Ekranın sağ kenarında, ortada duran su sayacı. Kapalıyken iki ince şişe (sen / o),
/// dokununca açılır: bardak ekle/çıkar, karşı taraf geride kaldıysa hatırlat.
struct WaterEdge: View {
    @EnvironmentObject var m: AppModel
    @State private var open = false
    @State private var local: Int?
    static let blue = Color(hex: 0x4E9AD6)

    var body: some View {
        if let w = m.summary?.water {
            let mine = local ?? (w.of(m.me)?.glasses ?? 0)
            let theirs = w.of(m.partner)?.glasses ?? 0
            let behind = theirs < Self.expected(w.goal) - 1
            HStack(spacing: 0) {
                if open {
                    VStack(alignment: .leading, spacing: 10) {
                        Text("Su").font(.pop(15, .heavy)).foregroundStyle(.white)
                        VStack(alignment: .leading, spacing: 5) {
                            Text("Sen · \(mine)/\(w.goal) bardak").font(.pop(12, .bold)).foregroundStyle(Color(hex: 0xBFD9F2))
                            cups(mine, w.goal)
                            HStack(spacing: 6) {
                                Button { if mine > 0 { local = mine - 1; send(-1) } } label: {
                                    Image(systemName: "minus").font(.system(size: 14, weight: .bold)).foregroundStyle(.white).frame(width: 38, height: 38).background(.white.opacity(0.12), in: Circle())
                                }
                                Button { local = mine + 1; Sound.pop(); send(1, done: mine + 1 == w.goal ? "Bugünkü su tamam" : nil) } label: {
                                    Label("Bir bardak", systemImage: "drop.fill").font(.pop(12, .bold)).foregroundStyle(.white)
                                        .frame(maxWidth: .infinity).frame(height: 38).background(Self.blue, in: Capsule())
                                }
                            }
                        }
                        VStack(alignment: .leading, spacing: 5) {
                            Text("\(m.name(m.partner)) · \(theirs)/\(w.goal) bardak").font(.pop(12, .bold)).foregroundStyle(Color(hex: 0xF2C9D3))
                            cups(theirs, w.goal)
                            Button {
                                m.run(done: "\(m.dative(m.partner)) su hatırlatması gitti") { try await API.shared.waterNudge() }
                            } label: {
                                Label(behind ? "Geride, hatırlat" : "Hatırlat", systemImage: "bell.badge.fill").font(.pop(12, .bold)).foregroundStyle(.white)
                                    .frame(maxWidth: .infinity).frame(height: 36).background(behind ? Color.burg : Color.white.opacity(0.12), in: Capsule())
                            }
                        }
                    }
                    .padding(14).frame(width: 196)
                    .background(Color.ink, in: UnevenRoundedRectangle(topLeadingRadius: 22, bottomLeadingRadius: 22))
                    .transition(.move(edge: .trailing).combined(with: .opacity))
                }
                // kenardaki sekme
                Button { Sound.tap(); withAnimation(.spring(response: 0.3)) { open.toggle() } } label: {
                    VStack(spacing: 6) {
                        Image(systemName: "drop.fill").font(.system(size: 14)).foregroundStyle(Self.blue)
                        HStack(alignment: .bottom, spacing: 4) {
                            bottle(mine, w.goal, Color.of(m.me))
                            bottle(theirs, w.goal, Color.of(m.partner), alert: behind)
                        }
                        Text("\(mine)·\(theirs)").font(.pop(9, .heavy)).foregroundStyle(open ? .white : Color.ink)
                    }
                    .padding(.horizontal, 6).padding(.vertical, 10)
                    .background(open ? Color.ink : .white, in: UnevenRoundedRectangle(topLeadingRadius: 16, bottomLeadingRadius: 16))
                    .overlay(UnevenRoundedRectangle(topLeadingRadius: 16, bottomLeadingRadius: 16).stroke(open ? Color.ink : Color(hex: 0xE3DCCD), lineWidth: 1.5))
                    .shadow(color: Color.ink.opacity(0.12), radius: 6, x: -2, y: 3)
                }
                .buttonStyle(.plain)
            }
            .onChange(of: w.of(m.me)?.glasses) { _, _ in local = nil }
        }
    }

    func send(_ d: Int, done: String? = nil) {
        m.run(done: done, sound: false) { try await API.shared.water(d) }
    }
    func bottle(_ n: Int, _ goal: Int, _ c: Color, alert: Bool = false) -> some View {
        let f = CGFloat(min(1, max(0, Double(n) / Double(goal))))
        return ZStack(alignment: .bottom) {
            Color(hex: 0xE3EEF8)
            Self.blue.frame(height: 46 * f)
            VStack { c.frame(height: 3); Spacer() }
        }
        .frame(width: 10, height: 46).clipShape(RoundedRectangle(cornerRadius: 5))
        .overlay(RoundedRectangle(cornerRadius: 5).stroke(alert ? Color.burg : Color(hex: 0xBFD3E6), lineWidth: 1))
    }
    func cups(_ n: Int, _ goal: Int) -> some View {
        HStack(spacing: 3) {
            ForEach(0..<goal, id: \.self) { i in
                UnevenRoundedRectangle(bottomLeadingRadius: 3, bottomTrailingRadius: 3).fill(i < n ? Self.blue : Color.white.opacity(0.15)).frame(width: 11, height: 14)
            }
        }
    }
    /// 08:00-22:00 arasına yayılmış beklenen bardak
    static func expected(_ goal: Int) -> Int {
        let c = Config.istanbul.dateComponents([.hour, .minute], from: .now)
        let h = Double(c.hour ?? 12) + Double(c.minute ?? 0) / 60
        return Int(Double(goal) * min(1, max(0, (h - 8) / 14)))
    }
}

/// Pil etiketi (yüzde, şarj, ne zaman alındığı)
struct BatteryChip: View {
    var b: BatteryInfo?
    var body: some View {
        if let b {
            let c: Color = b.charging ? .leaf : b.level < 15 ? Color(hex: 0xD9465A) : b.level < 35 ? Color(hex: 0xE8A23A) : .ink
            HStack(spacing: 2) {
                Image(systemName: b.charging ? "battery.100.bolt" : b.level < 15 ? "battery.0" : b.level < 50 ? "battery.25" : "battery.75").font(.system(size: 10, weight: .semibold))
                Text(b.label).font(.pop(9.5, .bold)).lineLimit(1)
            }
            .foregroundStyle(c).padding(.horizontal, 7).padding(.vertical, 2).background(.white.opacity(0.9), in: Capsule())
        }
    }
}
