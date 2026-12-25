// SuomisaaShared.swift
// Shared between the Watch app and the Watch complication extension.
// Source of truth: app/watch-shared (NOT targets/_shared: apple-targets would link that into every target twice).
// tools/sync-shared.mjs copies it into both watch targets.
// watchOS 9.0+ (Apple Watch Series 4 and newer). No third-party dependencies.

import Foundation

// MARK: - Configuration (injected into Info.plist from brand.config.json at prebuild)

enum SuomisaaConfig {
    private static func info(_ key: String) -> String? {
        Bundle.main.object(forInfoDictionaryKey: key) as? String
    }

    /// App Group shared by the Watch app and the complication extension.
    static var appGroupId: String { info("SuomisaaAppGroup") ?? "group.com.leaplaboratory.suomisaa" }
    /// MET Norway requires an identifying User-Agent (AGENTS.md: comes from brand.config.json).
    /// ASCII-folded ("Suomisää" → "Suomisaa") so the HTTP header is always valid.
    static var userAgent: String {
        let raw = info("SuomisaaUserAgent") ?? "Suomisaa/1.0 (ville-juhani.karjalainen@leaplaboratory.com)"
        return raw.folding(options: [.diacriticInsensitive], locale: Locale(identifier: "en_US_POSIX"))
    }
    static var defaultPlaceName: String { info("SuomisaaDefaultPlaceName") ?? "Helsinki" }
    static var defaultLat: Double { Double(info("SuomisaaDefaultLat") ?? "") ?? 60.1699 }
    static var defaultLon: Double { Double(info("SuomisaaDefaultLon") ?? "") ?? 24.9384 }
    /// MET Norway terms: do not re-request identical coordinates more often than every 30 min.
    static let cacheSeconds: TimeInterval = 30 * 60
    static let widgetKind = "SuomisaaComplication"
}

// MARK: - Models

struct WatchPlace: Codable, Hashable, Identifiable {
    var id: String
    var name: String
    var lat: Double
    var lon: Double
    /// true = "Oma sijainti" (GPS). Optional so older payloads still decode.
    var isHere: Bool?

    var isCurrentLocation: Bool { isHere ?? false }

    /// MET Norway asks for coordinates rounded to 4 decimals.
    var cacheKey: String { String(format: "%.4f,%.4f", lat, lon) }

    static let hereId = "here"

    static var fallback: WatchPlace {
        WatchPlace(id: hereId, name: SuomisaaConfig.defaultPlaceName,
                   lat: SuomisaaConfig.defaultLat, lon: SuomisaaConfig.defaultLon, isHere: true)
    }
}

struct HourPoint: Codable, Hashable, Identifiable {
    var time: Date
    var temperatureC: Double?
    var symbol: String
    var precipitationMm: Double
    var precipitationProbability: Double?
    var windSpeedMs: Double?
    var feelsLikeC: Double?

    var id: Date { time }
}

struct WeatherSnapshot: Codable, Hashable {
    var place: WatchPlace
    var updatedAt: Date
    /// "Ilmatieteen laitos" (synced from iPhone) or "MET Norway" (fetched on the watch).
    var source: String
    var hours: [HourPoint]

    /// The hour that is "now" for the given date (last point that has started).
    func current(at date: Date = Date()) -> HourPoint? {
        let started = hours.filter { $0.time <= date.addingTimeInterval(30 * 60) }
        return started.last ?? hours.first
    }

    func upcoming(from date: Date = Date(), count: Int) -> [HourPoint] {
        let future = hours.filter { $0.time > date }
        return Array(future.prefix(count))
    }

    func isFresh(at date: Date = Date()) -> Bool {
        date.timeIntervalSince(updatedAt) < SuomisaaConfig.cacheSeconds
    }

    var tempRange: ClosedRange<Double>? {
        let temps = hours.prefix(24).compactMap { $0.temperatureC }
        guard let lo = temps.min(), let hi = temps.max() else { return nil }
        return lo == hi ? (lo - 1)...(hi + 1) : lo...hi
    }
}

/// Payload the iPhone app sends with WCSession.updateApplicationContext (key "payload", JSON string).
struct PhonePayload: Codable {
    var v: Int
    var sentAt: Date
    var favorites: [WatchPlace]
    var selectedId: String?
    var here: WatchPlace?
    var snapshots: [WeatherSnapshot]?
    /// Future paid tier: StoreKit 2 entitlement mirrored from the iPhone. nil = not gated yet.
    var watchPro: Bool?
    /// Resolved app language from the iPhone picker: "fi" or "en".
    var language: String?
}

// MARK: - Language (App Group, then device)

enum AppLanguage {
    static let key = "suomisaa.language"

    /// Finnish or English. The in-app choice wins; otherwise the device language.
    static var code: String {
        if let stored = UserDefaults(suiteName: SuomisaaConfig.appGroupId)?.string(forKey: key),
           stored == "fi" || stored == "en" {
            return stored
        }
        let device = Locale.preferredLanguages.first?.lowercased() ?? "en"
        return device.hasPrefix("fi") ? "fi" : "en"
    }

    static var isFinnish: Bool { code == "fi" }
    static var locale: Locale { Locale(identifier: isFinnish ? "fi_FI" : "en_GB") }
}

enum L10n {
    static func t(_ fi: String, _ en: String) -> String { AppLanguage.isFinnish ? fi : en }

    static func symbol(_ symbol: String) -> String {
        switch symbol {
        case "clear": return t("Selkeää", "Clear")
        case "partly": return t("Puolipilvistä", "Partly cloudy")
        case "cloudy": return t("Pilvistä", "Cloudy")
        case "fog": return t("Sumua", "Fog")
        case "drizzle": return t("Tihkua", "Drizzle")
        case "rain": return t("Sadetta", "Rain")
        case "showers": return t("Sadekuuroja", "Showers")
        case "snow": return t("Lunta", "Snow")
        case "sleet": return t("Räntää", "Sleet")
        case "thunder": return t("Ukkosta", "Thunder")
        default: return t("Sää", "Weather")
        }
    }
}

// MARK: - Symbols & Finnish copy

enum WeatherSymbolStyle {
    /// Maps weather-core `WeatherSymbol` values to SF Symbols available on watchOS 9.
    static func sfSymbol(_ symbol: String) -> String {
        switch symbol {
        case "clear": return "sun.max.fill"
        case "partly": return "cloud.sun.fill"
        case "cloudy": return "cloud.fill"
        case "fog": return "cloud.fog.fill"
        case "drizzle": return "cloud.drizzle.fill"
        case "rain": return "cloud.rain.fill"
        case "showers": return "cloud.heavyrain.fill"
        case "snow": return "cloud.snow.fill"
        case "sleet": return "cloud.sleet.fill"
        case "thunder": return "cloud.bolt.rain.fill"
        default: return "cloud.fill"
        }
    }

    static func finnish(_ symbol: String) -> String {
        L10n.symbol(symbol)
    }

    /// Same rules as packages/weather-core/src/symbols.ts `symbolFromMet`.
    static func fromMet(_ code: String?) -> String {
        guard var base = code?.lowercased(), !base.isEmpty else { return "unknown" }
        for suffix in ["_day", "_night", "_polartwilight"] where base.hasSuffix(suffix) {
            base = String(base.dropLast(suffix.count))
        }
        if base.contains("thunder") { return "thunder" }
        if base.contains("sleet") { return "sleet" }
        if base.contains("snow") { return "snow" }
        if base.contains("shower") { return "showers" }
        if base.contains("drizzle") { return "drizzle" }
        if base.contains("rain") { return "rain" }
        if base.contains("fog") { return "fog" }
        if base == "clearsky" || base == "fair" { return "clear" }
        if base.contains("partly") { return "partly" }
        if base.contains("cloud") { return "cloudy" }
        return "unknown"
    }
}

enum FinnishFormat {
    private static let helsinki = TimeZone(identifier: "Europe/Helsinki") ?? .current

    private static var decimal: NumberFormatter {
        let f = NumberFormatter()
        f.locale = AppLanguage.locale
        f.numberStyle = .decimal
        f.minimumFractionDigits = 0
        f.maximumFractionDigits = 1
        return f
    }

    /// "−3°" with a real minus sign, rounded to whole degrees.
    static func temp(_ c: Double?) -> String {
        guard let c else { return "–°" }
        let rounded = Int(c.rounded())
        return rounded < 0 ? "−\(abs(rounded))°" : "\(rounded)°"
    }

    static func wind(_ ms: Double?) -> String {
        guard let ms else { return "– m/s" }
        return "\(Int(ms.rounded())) m/s"
    }

    static func mm(_ value: Double) -> String {
        if value <= 0 { return "0 mm" }
        let v = value < 0.1 ? 0.1 : value
        return "\(decimal.string(from: NSNumber(value: v)) ?? "0") mm"
    }

    static func percent(_ value: Double?) -> String? {
        guard let value else { return nil }
        return "\(Int(value.rounded())) %"
    }

    static func hour(_ date: Date) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = helsinki
        return String(format: "%02d", cal.component(.hour, from: date))
    }

    static func clock(_ date: Date) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = helsinki
        let c = cal.dateComponents([.hour, .minute], from: date)
        let separator = AppLanguage.isFinnish ? "." : ":"
        return String(format: "%02d\(separator)%02d", c.hour ?? 0, c.minute ?? 0)
    }
}

// MARK: - Shared storage (App Group UserDefaults)

final class SharedStore {
    static let shared = SharedStore()

    private let defaults: UserDefaults
    private let encoder: JSONEncoder = {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .secondsSince1970
        return e
    }()
    private let decoder: JSONDecoder = {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .secondsSince1970
        return d
    }()

    private enum Key {
        static let favorites = "suomisaa.watch.favorites"
        static let selectedId = "suomisaa.watch.selectedId"
        static let here = "suomisaa.watch.here"
        static let snapshots = "suomisaa.watch.snapshots"
        static let watchPro = "suomisaa.watch.pro"
        static let language = "suomisaa.language"
    }

    init(suiteName: String = SuomisaaConfig.appGroupId) {
        // Falls back to standard defaults if the App Group is not provisioned yet:
        // the app keeps working, only the complication cannot see the app's data.
        if FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: suiteName) != nil,
           let shared = UserDefaults(suiteName: suiteName) {
            defaults = shared
        } else {
            defaults = .standard
        }
    }

    private func read<T: Decodable>(_ type: T.Type, _ key: String) -> T? {
        guard let data = defaults.data(forKey: key) else { return nil }
        return try? decoder.decode(type, from: data)
    }

    private func write<T: Encodable>(_ value: T?, _ key: String) {
        guard let value, let data = try? encoder.encode(value) else {
            defaults.removeObject(forKey: key)
            return
        }
        defaults.set(data, forKey: key)
    }

    var favorites: [WatchPlace] {
        get { read([WatchPlace].self, Key.favorites) ?? [] }
        set { write(newValue, Key.favorites) }
    }

    var selectedId: String? {
        get { defaults.string(forKey: Key.selectedId) }
        set { defaults.set(newValue, forKey: Key.selectedId) }
    }

    var here: WatchPlace? {
        get { read(WatchPlace.self, Key.here) }
        set { write(newValue, Key.here) }
    }

    var watchPro: Bool? {
        get { defaults.object(forKey: Key.watchPro) as? Bool }
        set { defaults.set(newValue, forKey: Key.watchPro) }
    }

    private var snapshotMap: [String: WeatherSnapshot] {
        get { read([String: WeatherSnapshot].self, Key.snapshots) ?? [:] }
        set { write(newValue, Key.snapshots) }
    }

    func snapshot(for place: WatchPlace) -> WeatherSnapshot? {
        snapshotMap[place.id] ?? snapshotMap.values.first { $0.place.cacheKey == place.cacheKey }
    }

    func save(_ snapshot: WeatherSnapshot) {
        var map = snapshotMap
        map[snapshot.place.id] = snapshot
        // Keep the store small: only places that still exist.
        let keep = Set(([here?.id ?? WatchPlace.hereId] + favorites.map(\.id)))
        map = map.filter { keep.contains($0.key) }
        snapshotMap = map
    }

    /// The place the complication shows: the place last viewed on the watch, else "here".
    var complicationPlace: WatchPlace {
        let all = [here ?? .fallback] + favorites
        if let id = selectedId, let match = all.first(where: { $0.id == id }) { return match }
        return all[0]
    }

    func apply(_ payload: PhonePayload) {
        favorites = payload.favorites
        if let here = payload.here { self.here = here }
        if let id = payload.selectedId { selectedId = id }
        if let pro = payload.watchPro { watchPro = pro }
        if let language = payload.language, language == "fi" || language == "en" {
            defaults.set(language, forKey: Key.language)
        }
        for snap in payload.snapshots ?? [] { save(snap) }
    }
}

// MARK: - MET Norway client (direct HTTPS fallback; works standalone on the watch)

enum WeatherClientError: Error { case badStatus(Int), empty }

struct MetNorwayClient {
    var session: URLSession = .shared

    func fetch(_ place: WatchPlace) async throws -> WeatherSnapshot {
        var components = URLComponents(string: "https://api.met.no/weatherapi/locationforecast/2.0/complete")!
        components.queryItems = [
            URLQueryItem(name: "lat", value: String(format: "%.4f", place.lat)),
            URLQueryItem(name: "lon", value: String(format: "%.4f", place.lon)),
        ]
        var request = URLRequest(url: components.url!)
        request.setValue(SuomisaaConfig.userAgent, forHTTPHeaderField: "User-Agent")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.timeoutInterval = 20
        let (data, response) = try await session.data(for: request)
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw WeatherClientError.badStatus(http.statusCode)
        }
        let hours = try Self.parse(data)
        guard !hours.isEmpty else { throw WeatherClientError.empty }
        return WeatherSnapshot(place: place, updatedAt: Date(), source: "MET Norway", hours: hours)
    }

    // Minimal Locationforecast 2.0 decoding (only fields the watch shows).
    private struct Doc: Decodable {
        struct Props: Decodable { let timeseries: [Entry] }
        struct Entry: Decodable { let time: String; let data: DataBlock }
        struct DataBlock: Decodable {
            let instant: Instant
            let next_1_hours: Period?
            let next_6_hours: Period?
        }
        struct Instant: Decodable { let details: InstantDetails }
        struct InstantDetails: Decodable {
            let air_temperature: Double?
            let wind_speed: Double?
            let apparent_air_temperature: Double?
        }
        struct Period: Decodable { let summary: Summary?; let details: PeriodDetails? }
        struct Summary: Decodable { let symbol_code: String? }
        struct PeriodDetails: Decodable {
            let precipitation_amount: Double?
            let probability_of_precipitation: Double?
        }
        let properties: Props
    }

    static func parse(_ data: Data) throws -> [HourPoint] {
        let doc = try JSONDecoder().decode(Doc.self, from: data)
        let iso = ISO8601DateFormatter()
        return doc.properties.timeseries.prefix(48).compactMap { entry in
            guard let time = iso.date(from: entry.time) else { return nil }
            let d = entry.data
            let period = d.next_1_hours ?? d.next_6_hours
            let temp = d.instant.details.air_temperature
            let wind = d.instant.details.wind_speed
            return HourPoint(
                time: time,
                temperatureC: temp,
                symbol: WeatherSymbolStyle.fromMet(period?.summary?.symbol_code),
                precipitationMm: d.next_1_hours?.details?.precipitation_amount ?? 0,
                precipitationProbability: period?.details?.probability_of_precipitation,
                windSpeedMs: wind,
                feelsLikeC: d.instant.details.apparent_air_temperature ?? FeelsLike.windChill(temp, wind)
            )
        }
    }
}

enum FeelsLike {
    /// FMI/JAG-TI wind chill, valid for T <= 10 °C and wind > 1.3 m/s; otherwise the air temperature.
    static func windChill(_ t: Double?, _ ms: Double?) -> Double? {
        guard let t else { return nil }
        guard let ms, t <= 10, ms > 1.3 else { return t }
        let v = pow(ms * 3.6, 0.16)
        return 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v
    }
}

/// Picks synced FMI data from the iPhone when fresh, else fetches MET Norway directly.
struct WeatherRepository {
    var store: SharedStore = .shared
    var client = MetNorwayClient()

    /// Fresh cache (< 30 min) is always reused: MET Norway terms forbid re-requesting sooner.
    func snapshot(for place: WatchPlace) async -> WeatherSnapshot? {
        let cached = store.snapshot(for: place)
        if let cached, cached.isFresh() { return cached }
        do {
            let fresh = try await client.fetch(place)
            store.save(fresh)
            return fresh
        } catch {
            return cached
        }
    }
}
