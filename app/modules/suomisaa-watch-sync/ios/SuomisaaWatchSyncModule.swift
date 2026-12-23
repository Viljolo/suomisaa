import ExpoModulesCore
import Foundation
import WatchConnectivity
import WidgetKit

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

    /// Resolved app language ("fi" or "en") for widgets, controls and the Watch app.
    AsyncFunction("setLanguage") { (code: String) in
      AppGroupSync.writeLanguage(code)
      WatchSessionManager.shared.sendLanguage(code)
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

  func sendLanguage(_ code: String) {
    guard WCSession.isSupported() else { return }
    let session = WCSession.default
    guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
    // Application context is replaced as a whole, so keep the latest weather payload.
    lock.lock(); let json = latest; lock.unlock()
    var context: [String: Any] = ["language": code]
    if let json { context["payload"] = json }
    try? session.updateApplicationContext(context)
  }

  func send(_ json: String) throws {
    // Widgets and the watch read the same suite. Write it even when no watch is paired.
    AppGroupSync.write(json)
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

/// Writes the phone payload into the App Group using the same keys as `SharedStore` in SuomisaaShared.swift
/// (`suomisaa.watch.*`, dates as epoch seconds). Widgets and the watch decode that shape.
enum AppGroupSync {
  static let suiteName = "group.com.leaplaboratory.suomisaa"

  private static let encoder: JSONEncoder = {
    let encoder = JSONEncoder()
    encoder.dateEncodingStrategy = .secondsSince1970
    return encoder
  }()

  private static let decoder: JSONDecoder = {
    let decoder = JSONDecoder()
    decoder.dateDecodingStrategy = .secondsSince1970
    return decoder
  }()

  private enum Key {
    static let favorites = "suomisaa.watch.favorites"
    static let selectedId = "suomisaa.watch.selectedId"
    static let here = "suomisaa.watch.here"
    static let snapshots = "suomisaa.watch.snapshots"
    static let watchPro = "suomisaa.watch.pro"
    static let language = "suomisaa.language"
  }

  static func writeLanguage(_ code: String) {
    guard code == "fi" || code == "en", let defaults = UserDefaults(suiteName: suiteName) else { return }
    defaults.set(code, forKey: Key.language)
    WidgetCenter.shared.reloadAllTimelines()
    if #available(iOS 18.0, *) {
      ControlCenter.shared.reloadControls(ofKind: "SuomisaaControl")
      ControlCenter.shared.reloadControls(ofKind: "SuomisaaControlTemp")
    }
  }

  static func write(_ json: String) {
    guard let data = json.data(using: .utf8),
          let payload = try? decoder.decode(PhonePayload.self, from: data),
          let defaults = UserDefaults(suiteName: suiteName) else { return }

    if let encoded = try? encoder.encode(payload.favorites) {
      defaults.set(encoded, forKey: Key.favorites)
    }
    if let selectedId = payload.selectedId {
      defaults.set(selectedId, forKey: Key.selectedId)
    } else {
      defaults.removeObject(forKey: Key.selectedId)
    }
    if let here = payload.here, let encoded = try? encoder.encode(here) {
      defaults.set(encoded, forKey: Key.here)
    }
    if let pro = payload.watchPro {
      defaults.set(pro, forKey: Key.watchPro)
    }
    if let language = payload.language, language == "fi" || language == "en" {
      defaults.set(language, forKey: Key.language)
    }

    var map = (defaults.data(forKey: Key.snapshots).flatMap { try? decoder.decode([String: WeatherSnapshot].self, from: $0) }) ?? [:]
    for snapshot in payload.snapshots ?? [] {
      map[snapshot.place.id] = snapshot
    }
    let keep = Set(([payload.here?.id ?? "here"] + payload.favorites.map(\.id)))
    map = map.filter { keep.contains($0.key) }
    if let encoded = try? encoder.encode(map) {
      defaults.set(encoded, forKey: Key.snapshots)
    }

    WidgetCenter.shared.reloadAllTimelines()
    if #available(iOS 18.0, *) {
      ControlCenter.shared.reloadControls(ofKind: "SuomisaaControl")
      ControlCenter.shared.reloadControls(ofKind: "SuomisaaControlTemp")
    }
  }
}

private struct PhonePlace: Codable {
  var id: String
  var name: String
  var lat: Double
  var lon: Double
  var isHere: Bool?
}

private struct PhoneHour: Codable {
  var time: Date
  var temperatureC: Double?
  var symbol: String
  var precipitationMm: Double
  var precipitationProbability: Double?
  var windSpeedMs: Double?
  var feelsLikeC: Double?
}

private struct WeatherSnapshot: Codable {
  var place: PhonePlace
  var updatedAt: Date
  var source: String
  var hours: [PhoneHour]
}

private struct PhonePayload: Codable {
  var v: Int
  var sentAt: Date
  var favorites: [PhonePlace]
  var selectedId: String?
  var here: PhonePlace?
  var snapshots: [WeatherSnapshot]?
  var watchPro: Bool?
  var language: String?
}
