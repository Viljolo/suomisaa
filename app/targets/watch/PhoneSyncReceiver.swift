import Foundation
import WatchConnectivity

/// Receives favorites + FMI snapshots from the iPhone app (WCSession application context).
/// Optional: the watch app works standalone with MET Norway when the phone is away.
final class PhoneSyncReceiver: NSObject, WCSessionDelegate {
    private let onPayload: (PhonePayload) -> Void
    private let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .secondsSince1970
        return d
    }()

    init(onPayload: @escaping (PhonePayload) -> Void) {
        self.onPayload = onPayload
        super.init()
    }

    func activate() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    private func handle(_ context: [String: Any]) {
        if let language = context["language"] as? String, language == "fi" || language == "en" {
            UserDefaults(suiteName: SuomisaaConfig.appGroupId)?.set(language, forKey: AppLanguage.key)
        }
        guard let json = context["payload"] as? String, let data = json.data(using: .utf8),
              let payload = try? decoder.decode(PhonePayload.self, from: data) else { return }
        onPayload(payload)
    }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        if state == .activated, !session.receivedApplicationContext.isEmpty {
            handle(session.receivedApplicationContext)
        }
    }

    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        handle(applicationContext)
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        handle(userInfo)
    }
}
