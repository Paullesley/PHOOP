import UIKit
import WebKit

@main
final class App: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let config = UISceneConfiguration(name: nil, sessionRole: session.role)
        config.delegateClass = Scene.self
        return config
    }
}

final class Scene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let screen = Dashboard()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = screen
        self.window = window
        window.makeKeyAndVisible()
    }
    func sceneDidEnterBackground(_ scene: UIScene) { screen.band.setBackground(true) }
    func sceneWillEnterForeground(_ scene: UIScene) { screen.band.setBackground(false) }
    func sceneDidDisconnect(_ scene: UIScene) { screen.band.stop() }
    func sceneWillResignActive(_ scene: UIScene) { screen.cover.isHidden = false }
    func sceneDidBecomeActive(_ scene: UIScene) { screen.cover.isHidden = true }
}

// WKUserContentController retains its handlers. Keep the controller link weak.
final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    weak var screen: Dashboard?
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        let origin = message.frameInfo.securityOrigin
        guard let screen, message.frameInfo.isMainFrame, message.webView === screen.web,
              origin.protocol == "https", origin.host == Dashboard.site.host,
              [0,443].contains(origin.port), screen.trusted(screen.web.url),
              ["/","/index.html"].contains(screen.web.url?.path ?? ""),
              let command = message.body as? String else { replyHandler(nil,"Not allowed"); return }
        switch command {
        case "connect":
            guard screen.view.window?.windowScene?.activationState == .foregroundActive else {
                replyHandler(nil,"Open Tempo to connect"); return
            }
            screen.band.start()
        case "stop": screen.band.stop()
        case "status": break
        default: replyHandler(nil,"Unknown command"); return
        }
        replyHandler(screen.band.snapshot(),nil)
    }
}

final class Dashboard: UIViewController, WKNavigationDelegate, WKUIDelegate {
    static let site = URL(string:"https://tempo-circle.paullesley123.workers.dev/")!
    let band = Band()
    let cover = UIView()
    private(set) var web: WKWebView!
    private let retry = UIButton(type: .system)

    override func viewDidLoad() {
        super.viewDidLoad()
        overrideUserInterfaceStyle = .dark
        view.backgroundColor = UIColor(red:0.07,green:0.05,blue:0.1,alpha:1)
        let config = WKWebViewConfiguration()
        let bridge = Bridge()
        bridge.screen = self
        config.userContentController.addScriptMessageHandler(bridge, contentWorld: .page, name:"tempoPulse")
        let script = Bundle.main.url(forResource:"Native", withExtension:"js")!
        config.userContentController.addUserScript(WKUserScript(
            source:try! String(contentsOf:script,encoding:.utf8),injectionTime:.atDocumentEnd,forMainFrameOnly:true))
        web = WKWebView(frame:view.bounds,configuration:config)
        web.autoresizingMask = [.flexibleWidth,.flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = view.backgroundColor
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(web)
        retry.setTitle("Tempo unavailable · Tap to retry",for:.normal)
        retry.frame = view.bounds
        retry.autoresizingMask = [.flexibleWidth,.flexibleHeight]
        retry.addTarget(self,action:#selector(loadHome),for:.touchUpInside)
        view.addSubview(retry)
        cover.backgroundColor = view.backgroundColor
        cover.frame = view.bounds
        cover.autoresizingMask = [.flexibleWidth,.flexibleHeight]
        cover.isHidden = true
        view.addSubview(cover)
        band.choose = { [weak self] name, callback in
            self?.ask("Connect to " + name + "?",
                "Check that this is your band. Tempo can read heart rate while locked for up to three hours. Disconnect from the heart rate panel to stop.",
                "Connect",callback)
        }
        loadHome()
    }

    @objc private func loadHome() {
        retry.isHidden = true
        web.load(URLRequest(url: Self.site))
    }
    func trusted(_ url: URL?) -> Bool {
        guard let url else { return false }
        return url.scheme == "https" && url.host == Self.site.host && (url.port ?? 443) == 443
    }
    private func ask(_ title: String, _ body: String, _ accept: String, _ answer: @escaping (Bool)->Void) {
        guard presentedViewController == nil else { answer(false); return }
        let alert = UIAlertController(title:title,message:body,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"Cancel",style:.cancel) { _ in answer(false) })
        alert.addAction(UIAlertAction(title:accept,style:.default) { _ in answer(true) })
        present(alert,animated:true)
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy)->Void) {
        let url = action.request.url
        guard action.targetFrame?.isMainFrame == true, trusted(url) else {
            decisionHandler(.cancel)
            if url?.host == "accounts.google.com" {
                ask("Link Fitbit in Safari", "Sign into the same Tempo account in Safari and connect Google Health there. Then return to Tempo and refresh.", "Open Tempo in Safari") { yes in
                    if yes { UIApplication.shared.open(Self.site) }
                }
            }
            return
        }
        decisionHandler(.allow)
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { band.stop() }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { band.stop(); retry.isHidden = false }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { retry.isHidden = false }
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { retry.isHidden = false }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        ask("Tempo", message, "Continue", completionHandler)
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        guard presentedViewController == nil else { completionHandler(); return }
        let alert = UIAlertController(title:"Tempo",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"OK",style:.default) { _ in completionHandler() })
        present(alert,animated:true)
    }
}
