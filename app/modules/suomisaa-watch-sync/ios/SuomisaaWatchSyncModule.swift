import ExpoModulesCore
import WatchConnectivity

/// iPhone side of the Watch sync. No accounts, no server: favorites go phone → watch over
/// WatchConnectivity (latest-state-wins application context).
public class SuomisaaWatchSyncModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SuomisaaWatchSync")

    OnCreate {
      WatchSessionManager.shared.activate()
    }

    Function("isSupported") { () -> Bool in
      WCSession.isSupported()
    }

    AsyncFunction("getState") { () -> [String: Bool] in
      WatchSessionManager.shared.state()
    }

    /// `json` is the PhonePayload (see watch-shared/SuomisaaShared.swift), encoded by app-integration/watchSync.ts.
    AsyncFunction("updateContext") { (json: String) in
      try WatchSessionManager.shared.send(json)
    }
  }
}

final class WatchSessionManager: NSObject, WCSessionDelegate {
  static let shared = WatchSessionManager()
  /// Latest payload; re-sent after activation or when the watch app gets installed.
  private var latest: String?
  private let lock = NSLock()

  func activate() {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    if session.delegate == nil { session.delegate = self }
    if session.activationState != .activated { session.activate() }
  }

  func state() -> [String: Bool] {
    guard WCSession.isSupported() else { return ["supported": false] }
    let s = WCSession.default
    return [
      "supported": true,
      "activated": s.activationState == .activated,
      "paired": s.isPaired,
      "watchAppInstalled": s.isWatchAppInstalled,
      "reachable": s.isReachable,
    ]
  }

  func send(_ json: String) throws {
    guard WCSession.isSupported() else { return }
    lock.lock(); latest = json; lock.unlock()
    let session = WCSession.default
    guard session.activationState == .activated else {
      activate()
      return
    }
    guard session.isPaired, session.isWatchAppInstalled else { return }
    try session.updateApplicationContext(["payload": json])
  }

  private func flush() {
    lock.lock(); let json = latest; lock.unlock()
    if let json { try? send(json) }
  }

  func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
    if activationState == .activated { flush() }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}

  func sessionDidDeactivate(_ session: WCSession) {
    // Switching between paired watches: re-activate for the new watch.
    session.activate()
  }

  func sessionWatchStateDidChange(_ session: WCSession) {
    flush()
  }
}
