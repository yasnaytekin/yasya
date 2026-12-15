import SwiftUI
import WebKit

/// Ana sayfadaki salon: arka plan + koltuk + iki kedi, hareketli (sunucunun SVG'si, CSS animasyonlarıyla).
/// Kediye dokununca zıplar ve tık sesi gelir.
struct HomeSceneView: View {
    @EnvironmentObject var m: AppModel
    var sofa: String? = nil      // önizleme için
    var bg: String? = nil
    @State private var svg = ""

    var body: some View {
        SceneWeb(svg: svg) { user in
            Sound.tap()
            Tracker.shared.tap("salon.kedi.\(user)")
        }
        .task(id: key) { await load() }
    }
    var key: String { "\(m.imageVersion)-\(sofa ?? "")-\(bg ?? "")" }
    func load() async {
        var path = "/home/scene.svg"
        var q: [String] = []
        if let sofa { q.append("sofa=\(sofa)") }
        if let bg { q.append("bg=\(bg)") }
        if !q.isEmpty { path += "?" + q.joined(separator: "&") }
        if let s = try? await API.shared.svg(path), s.contains("<svg") { svg = s }
    }
}

struct SceneWeb: UIViewRepresentable {
    var svg: String
    var onTap: (String) -> Void

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(context.coordinator, name: "tap")
        let w = WKWebView(frame: .zero, configuration: cfg)
        w.isOpaque = false; w.backgroundColor = .clear; w.scrollView.backgroundColor = .clear
        w.scrollView.isScrollEnabled = false; w.scrollView.bounces = false
        return w
    }
    func updateUIView(_ w: WKWebView, context: Context) {
        context.coordinator.onTap = onTap
        guard !svg.isEmpty, context.coordinator.last != svg else { return }
        context.coordinator.last = svg
        w.loadHTMLString(Self.html(svg), baseURL: nil)
    }
    static func dismantleUIView(_ w: WKWebView, coordinator: Coord) {
        w.configuration.userContentController.removeScriptMessageHandler(forName: "tap")
    }
    func makeCoordinator() -> Coord { Coord(onTap: onTap) }

    final class Coord: NSObject, WKScriptMessageHandler {
        var last = ""
        var onTap: (String) -> Void
        init(onTap: @escaping (String) -> Void) { self.onTap = onTap }
        func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
            if let u = message.body as? String { onTap(u) }
        }
    }

    static func html(_ svg: String) -> String {
        """
        <html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
        <style>html,body{margin:0;height:100%;overflow:hidden;background:transparent;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;-webkit-touch-callout:none}svg{width:100%;height:100%;display:block}</style></head>
        <body>\(svg)<script>
        document.querySelectorAll('.catslot').forEach(function(g){g.addEventListener('click',function(){
          g.classList.remove('hop'); void g.getBoundingClientRect(); g.classList.add('hop');
          setTimeout(function(){g.classList.remove('hop')},750);
          try{webkit.messageHandlers.tap.postMessage(g.getAttribute('data-user')||'')}catch(e){}
        })});
        </script></body></html>
        """
    }
}
