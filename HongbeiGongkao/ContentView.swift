import SwiftUI
import WebKit

struct ContentView: View {
    var body: some View {
        WebViewContainer()
    }
}

struct WebViewContainer: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.preferences.javaScriptEnabled = true
        config.allowsInlineMediaPlayback = true
        let webView = WKWebView(frame: .zero, configuration: config)
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.backgroundColor = UIColor(red: 0.957, green: 0.965, blue: 0.980, alpha: 1)
        context.coordinator.webView = webView
        loadOfflineBundle(into: webView)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    private func loadOfflineBundle(into webView: WKWebView) {
        let fm = FileManager.default
        let docs = fm.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let target = docs.appendingPathComponent("www", isDirectory: true)
        let entry = target.appendingPathComponent("index.html")

        if !fm.fileExists(atPath: entry.path) {
            if let bundled = Bundle.main.url(forResource: "www", withExtension: nil) {
                try? fm.removeItem(at: target)
                try? fm.copyItem(at: bundled, to: target)
            }
        }
        if fm.fileExists(atPath: entry.path) {
            webView.loadFileURL(entry, allowingReadAccessTo: target)
        } else if let bundled = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "www") {
            webView.loadFileURL(bundled, allowingReadAccessTo: bundled.deletingLastPathComponent())
        }
    }

    class Coordinator {
        weak var webView: WKWebView?
    }
}
