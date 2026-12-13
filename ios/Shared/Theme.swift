import SwiftUI

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB, red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
    static let ink = Color(hex: 0x2E2420)
    static let paper = Color(hex: 0xF6F3EA)
    static let leaf = Color(hex: 0x4F7A4A)
    static let darkLeaf = Color(hex: 0x2F4A2C)
    static let burg = Color(hex: 0x8E2B45)
    static let brown = Color(hex: 0x6B4226)
    static let kraft = Color(hex: 0xE9DCC6)
    static let mute = Color(hex: 0x6B5D52)
    static let sage = Color(hex: 0xE7EEDC)
    static let pinkSoft = Color(hex: 0xF2C9D3)

    static func of(_ user: String) -> Color { user == "asya" ? .burg : .leaf }
}

/// Poppins (CI'da indirilip pakete konur). Yoksa sistem fontuna düşer.
extension Font {
    static func pop(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        let name: String
        switch weight {
        case .heavy, .black: name = "Poppins-ExtraBold"
        case .bold: name = "Poppins-Bold"
        case .semibold: name = "Poppins-SemiBold"
        case .medium: name = "Poppins-Medium"
        default: name = "Poppins-Regular"
        }
        return .custom(name, size: size)
    }
}

extension Int {
    /// 10250 → "10.250"
    var tr: String {
        let f = NumberFormatter(); f.numberStyle = .decimal; f.locale = Locale(identifier: "tr_TR")
        return f.string(from: NSNumber(value: self)) ?? "\(self)"
    }
}

struct Bar: View {
    var value: Double   // 0…1
    var color: Color
    var track: Color = .white
    var height: CGFloat = 7
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(track)
                Capsule().fill(color).frame(width: max(height, g.size.width * min(1, max(0, value))))
            }
        }
        .frame(height: height)
    }
}

struct SectionLabel: View {
    var text: String; var color: Color
    var body: some View {
        Text(text.uppercased(with: Locale(identifier: "tr_TR"))).font(.pop(9, .bold)).tracking(1).foregroundStyle(color)
    }
}
