import UIKit
import WebKit

/// Sunucunun çizdiği kedi SVG'lerini PNG'ye çevirir ve App Group'a yazar.
/// Widget'lar SVG çizemediği için resimleri buradan okur.
@MainActor
final class CatRenderer {
    static let shared = CatRenderer()
    private var lastHash: [String: Int] = [:]
    private lazy var web: WKWebView = {
        let w = WKWebView(frame: CGRect(x: 0, y: 0, width: 270, height: 280))
        w.isOpaque = false
        w.backgroundColor = .clear
        w.scrollView.backgroundColor = .clear
        return w
    }()
    private var loadCont: CheckedContinuation<Void, Never>?
    private lazy var nav: NavDelegate = NavDelegate(done: { [weak self] in self?.loadCont?.resume(); self?.loadCont = nil })

    /// key → sunucu yolu
    private func jobs() -> [(String, String)] {
        var list: [(String, String)] = [("pet", "/pet.svg")]
        for u in ["asya", "yasin"] { for k in ["film", "food", "steps"] { list.append(("\(u)-\(k)", "/cats/\(u)/\(k).svg")) } }
        return list
    }

    func renderAll() async {
        guard Store.isPaired else { return }
        for (key, path) in jobs() {
            guard let svg = try? await API.shared.svg(path) else { continue }
            let h = svg.hashValue
            if lastHash[key] == h, FileManager.default.fileExists(atPath: Store.imageURL(key).path) { continue }
            if let png = await render(svg) {
                try? png.write(to: Store.imageURL(key), options: .atomic)
                lastHash[key] = h
            }
        }
    }

    func image(_ key: String) -> UIImage? { Store.image(key).flatMap(UIImage.init(data:)) }

    private func render(_ svg: String) async -> Data? {
        web.navigationDelegate = nav
        // ekranda olmayan WKWebView boş görüntü verebiliyor: pencereye görünmez şekilde ekle
        if web.window == nil,
           let win = UIApplication.shared.connectedScenes.compactMap({ ($0 as? UIWindowScene)?.windows.first }).first {
            web.frame = CGRect(x: -2000, y: 0, width: 270, height: 280)
            win.addSubview(web)
        }
        let html = """
        <html><head><meta name="viewport" content="width=270,initial-scale=1"><style>html,body{margin:0;background:transparent}svg{width:270px;height:280px;display:block}</style></head><body>\(svg)</body></html>
        """
        await withCheckedContinuation { c in
            loadCont = c
            web.loadHTMLString(html, baseURL: nil)
        }
        let conf = WKSnapshotConfiguration()
        conf.rect = CGRect(x: 0, y: 0, width: 270, height: 280)
        conf.snapshotWidth = 540   // 2x
        conf.afterScreenUpdates = true
        let img = try? await web.takeSnapshot(configuration: conf)
        return img?.pngData()
    }

    @MainActor private final class NavDelegate: NSObject, WKNavigationDelegate {
        let done: @MainActor () -> Void
        init(done: @escaping @MainActor () -> Void) { self.done = done }
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { done() }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { done() }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { done() }
    }
}
