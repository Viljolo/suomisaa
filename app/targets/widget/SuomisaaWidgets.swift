// iPhone Home Screen and Lock Screen Widgets (WidgetKit)
// iOS 17.0+ required for newer lock screen families and interactive features.
// Home screen: small, medium, large. Lock screen: circular, rectangular, inline.

import SwiftUI
import WidgetKit
import AppIntents

// MARK: - Configuration (from brand.config.json via Info.plist)

enum WidgetConfig {
    private static func info(_ key: String) -> String? {
        Bundle.main.object(forInfoDictionaryKey: key) as? String
    }

    static var appGroupId: String { info("SuomisaaAppGroup") ?? "group.com.leaplaboratory.suomisaa" }
    static var userAgent: String {
        let raw = info("SuomisaaUserAgent") ?? "Suomisaa/1.1 (ville-juhani.karjalainen@leaplaboratory.com)"
        return raw.folding(options: [.diacriticInsensitive], locale: Locale(identifier: "en_US_POSIX"))
    }
    static var defaultPlaceName: String { info("SuomisaaDefaultPlaceName") ?? "Helsinki" }
    static var defaultLat: Double { Double(info("SuomisaaDefaultLat") ?? "") ?? 60.1699 }
    static var defaultLon: Double { Double(info("SuomisaaDefaultLon") ?? "") ?? 24.9384 }
    static let cacheSeconds: TimeInterval = 30 * 60
    static let widgetKind = "SuomisaaWidget"
}


// MARK: - Language (App Group, then device)

enum WidgetLanguage {
    static var isFinnish: Bool {
        if let stored = UserDefaults(suiteName: WidgetConfig.appGroupId)?.string(forKey: "suomisaa.language"),
           stored == "fi" || stored == "en" {
            return stored == "fi"
        }
        let device = Locale.preferredLanguages.first?.lowercased() ?? "en"
        return device.hasPrefix("fi")
    }
}

enum WidgetL10n {
    static func t(_ fi: String, _ en: String) -> String { WidgetLanguage.isFinnish ? fi : en }
}

// MARK: - Models (shared with watch via App Group)

struct WidgetPlace: Codable, Hashable, Identifiable, Sendable {
    var id: String
    var name: String
    var lat: Double
    var lon: Double
    var isHere: Bool?

    var isCurrentLocation: Bool { isHere ?? false }
    var cacheKey: String { String(format: "%.4f,%.4f", lat, lon) }

    static let hereId = "here"

    static var fallback: WidgetPlace {
        WidgetPlace(id: hereId, name: WidgetConfig.defaultPlaceName,
                   lat: WidgetConfig.defaultLat, lon: WidgetConfig.defaultLon, isHere: true)
    }
}

struct WidgetHourPoint: Codable, Hashable, Identifiable, Sendable {
    var time: Date
    var temperatureC: Double?
    var symbol: String
    var precipitationMm: Double
    var precipitationProbability: Double?
    var windSpeedMs: Double?
    var feelsLikeC: Double?

    var id: Date { time }
}

struct WidgetWeatherSnapshot: Codable, Hashable, Sendable {
    var place: WidgetPlace
    var updatedAt: Date
    var source: String
    var hours: [WidgetHourPoint]

    func current(at date: Date = Date()) -> WidgetHourPoint? {
        let started = hours.filter { $0.time <= date.addingTimeInterval(30 * 60) }
        return started.last ?? hours.first
    }

    func upcoming(from date: Date = Date(), count: Int) -> [WidgetHourPoint] {
        let future = hours.filter { $0.time > date }
        return Array(future.prefix(count))
    }

    func isFresh(at date: Date = Date()) -> Bool {
        date.timeIntervalSince(updatedAt) < WidgetConfig.cacheSeconds
    }

    var tempRange: ClosedRange<Double>? {
        let temps = hours.prefix(24).compactMap { $0.temperatureC }
        guard let lo = temps.min(), let hi = temps.max() else { return nil }
        return lo == hi ? (lo - 1)...(hi + 1) : lo...hi
    }
}

// MARK: - Symbol mapping

enum WidgetSymbolStyle {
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
        switch symbol {
        case "clear": return WidgetL10n.t("Selkeää", "Clear")
        case "partly": return WidgetL10n.t("Puolipilvistä", "Partly cloudy")
        case "cloudy": return WidgetL10n.t("Pilvistä", "Cloudy")
        case "fog": return WidgetL10n.t("Sumua", "Fog")
        case "drizzle": return WidgetL10n.t("Tihkua", "Drizzle")
        case "rain": return WidgetL10n.t("Sadetta", "Rain")
        case "showers": return WidgetL10n.t("Kuuroja", "Showers")
        case "snow": return WidgetL10n.t("Lunta", "Snow")
        case "sleet": return WidgetL10n.t("Räntää", "Sleet")
        case "thunder": return WidgetL10n.t("Ukkosta", "Thunder")
        default: return WidgetL10n.t("Sää", "Weather")
        }
    }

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

// MARK: - Finnish formatting

enum WidgetFinnishFormat {
    private static let helsinki = TimeZone(identifier: "Europe/Helsinki") ?? .current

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
        let formatter = NumberFormatter()
        formatter.locale = Locale(identifier: WidgetLanguage.isFinnish ? "fi_FI" : "en_GB")
        formatter.numberStyle = .decimal
        formatter.maximumFractionDigits = 1
        return "\(formatter.string(from: NSNumber(value: v)) ?? "0") mm"
    }

    static func percent(_ value: Double?) -> String {
        guard let value else { return "–" }
        return "\(Int(value.rounded())) %"
    }

    static func hour(_ date: Date) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = helsinki
        return String(format: "%02d", cal.component(.hour, from: date))
    }

    static func shortTime(_ date: Date) -> String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = helsinki
        let c = cal.dateComponents([.hour, .minute], from: date)
        let separator = WidgetLanguage.isFinnish ? "." : ":"
        return String(format: "%d\(separator)%02d", c.hour ?? 0, c.minute ?? 0)
    }
}

// MARK: - Shared Storage (App Group)

final class WidgetStore: @unchecked Sendable {
    static let shared = WidgetStore()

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
    }

    init(suiteName: String = WidgetConfig.appGroupId) {
        // Only use the App Group when this build is actually entitled to it. Without the
        // entitlement the suite silently drops writes, so fall back to local defaults and
        // let the widget fetch its own weather.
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

    var favorites: [WidgetPlace] {
        get { read([WidgetPlace].self, Key.favorites) ?? [] }
        set { write(newValue, Key.favorites) }
    }

    var selectedId: String? {
        get { defaults.string(forKey: Key.selectedId) }
        set { defaults.set(newValue, forKey: Key.selectedId) }
    }

    var here: WidgetPlace? {
        get { read(WidgetPlace.self, Key.here) }
        set { write(newValue, Key.here) }
    }

    private var snapshotMap: [String: WidgetWeatherSnapshot] {
        get { read([String: WidgetWeatherSnapshot].self, Key.snapshots) ?? [:] }
        set { write(newValue, Key.snapshots) }
    }

    func snapshot(for place: WidgetPlace) -> WidgetWeatherSnapshot? {
        snapshotMap[place.id] ?? snapshotMap.values.first { $0.place.cacheKey == place.cacheKey }
    }

    func save(_ snapshot: WidgetWeatherSnapshot) {
        var map = snapshotMap
        map[snapshot.place.id] = snapshot
        let keep = Set(([here?.id ?? WidgetPlace.hereId] + favorites.map(\.id)))
        map = map.filter { keep.contains($0.key) }
        snapshotMap = map
    }

    var widgetPlace: WidgetPlace {
        let all = [here ?? .fallback] + favorites
        if let id = selectedId, let match = all.first(where: { $0.id == id }) { return match }
        return all[0]
    }

    func place(for id: String?) -> WidgetPlace {
        guard let id else { return widgetPlace }
        if id == "here" { return here ?? .fallback }
        return favorites.first { $0.id == id } ?? here ?? .fallback
    }

    var allPlaces: [WidgetPlace] {
        [here ?? .fallback] + favorites.filter { !($0.isHere ?? false) }
    }
}

// MARK: - MET Norway Client

struct WidgetMetClient: Sendable {
    func fetch(_ place: WidgetPlace) async throws -> WidgetWeatherSnapshot {
        var components = URLComponents(string: "https://api.met.no/weatherapi/locationforecast/2.0/complete")!
        components.queryItems = [
            URLQueryItem(name: "lat", value: String(format: "%.4f", place.lat)),
            URLQueryItem(name: "lon", value: String(format: "%.4f", place.lon)),
        ]
        var request = URLRequest(url: components.url!)
        request.setValue(WidgetConfig.userAgent, forHTTPHeaderField: "User-Agent")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        request.timeoutInterval = 20
        let (data, response) = try await URLSession.shared.data(for: request)
        if let http = response as? HTTPURLResponse, !(200..<300).contains(http.statusCode) {
            throw NSError(domain: "MET", code: http.statusCode)
        }
        let hours = try Self.parse(data)
        guard !hours.isEmpty else { throw NSError(domain: "MET", code: 0, userInfo: [NSLocalizedDescriptionKey: "Empty"]) }
        return WidgetWeatherSnapshot(place: place, updatedAt: Date(), source: "MET Norway", hours: hours)
    }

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

    static func parse(_ data: Data) throws -> [WidgetHourPoint] {
        let doc = try JSONDecoder().decode(Doc.self, from: data)
        let iso = ISO8601DateFormatter()
        return doc.properties.timeseries.prefix(48).compactMap { entry in
            guard let time = iso.date(from: entry.time) else { return nil }
            let d = entry.data
            let period = d.next_1_hours ?? d.next_6_hours
            let temp = d.instant.details.air_temperature
            let wind = d.instant.details.wind_speed
            return WidgetHourPoint(
                time: time,
                temperatureC: temp,
                symbol: WidgetSymbolStyle.fromMet(period?.summary?.symbol_code),
                precipitationMm: d.next_1_hours?.details?.precipitation_amount ?? 0,
                precipitationProbability: period?.details?.probability_of_precipitation,
                windSpeedMs: wind,
                feelsLikeC: d.instant.details.apparent_air_temperature
            )
        }
    }
}

// MARK: - Weather Repository

struct WidgetRepository: Sendable {
    private let store = WidgetStore.shared
    private let client = WidgetMetClient()

    func snapshot(for place: WidgetPlace) async -> WidgetWeatherSnapshot? {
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

// MARK: - AppIntent for configurable favorite place

struct SelectPlaceIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Valitse paikka"
    static var description: IntentDescription = IntentDescription("Valitse oma sijainti tai suosikki.")

    @Parameter(title: "Paikka")
    var place: PlaceEntity?

    static var parameterSummary: some ParameterSummary {
        Summary("Paikka: \(\.$place)")
    }
}

struct PlaceQuery: EntityQuery {
    func entities(for identifiers: [String]) async throws -> [PlaceEntity] {
        let store = WidgetStore.shared
        return identifiers.compactMap { id -> PlaceEntity? in
            if id == "here" {
                let place = store.here ?? .fallback
                return PlaceEntity(id: "here", name: WidgetL10n.t("Oma sijainti", "Current location"), lat: place.lat, lon: place.lon)
            }
            if let fav = store.favorites.first(where: { $0.id == id }) {
                return PlaceEntity(id: fav.id, name: fav.name, lat: fav.lat, lon: fav.lon)
            }
            return nil
        }
    }

    func suggestedEntities() async throws -> [PlaceEntity] {
        let store = WidgetStore.shared
        var results = [PlaceEntity(id: "here", name: WidgetL10n.t("Oma sijainti", "Current location"), lat: store.here?.lat ?? WidgetConfig.defaultLat, lon: store.here?.lon ?? WidgetConfig.defaultLon)]
        for fav in store.favorites {
            results.append(PlaceEntity(id: fav.id, name: fav.name, lat: fav.lat, lon: fav.lon))
        }
        return results
    }

    func defaultResult() async -> PlaceEntity? {
        try? await suggestedEntities().first
    }
}

struct PlaceEntity: AppEntity {
    static var typeDisplayRepresentation = TypeDisplayRepresentation(name: "Paikka")
    static var defaultQuery = PlaceQuery()

    var id: String
    var name: String
    var lat: Double
    var lon: Double

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(name)")
    }
}

// MARK: - Timeline Entry

struct WidgetEntry: TimelineEntry {
    let date: Date
    let place: WidgetPlace
    let hour: WidgetHourPoint?
    let hours: [WidgetHourPoint]
    let range: ClosedRange<Double>?

    static var placeholder: WidgetEntry {
        WidgetEntry(
            date: Date(),
            place: .fallback,
            hour: WidgetHourPoint(time: Date(), temperatureC: -3, symbol: "partly",
                                  precipitationMm: 0, precipitationProbability: 10,
                                  windSpeedMs: 4, feelsLikeC: -8),
            hours: [],
            range: -6...(-1)
        )
    }
}

// MARK: - Timeline Provider

struct WidgetProvider: AppIntentTimelineProvider {
    typealias Entry = WidgetEntry
    typealias Intent = SelectPlaceIntent

    func placeholder(in context: Context) -> WidgetEntry { .placeholder }

    func snapshot(for configuration: SelectPlaceIntent, in context: Context) async -> WidgetEntry {
        if context.isPreview { return .placeholder }
        let store = WidgetStore.shared
        let place = Self.resolve(configuration)
        var snapshot = store.snapshot(for: place)
        if snapshot == nil { snapshot = await WidgetRepository().snapshot(for: place) }
        return makeEntry(for: place, snapshot: snapshot, date: Date())
    }

    func timeline(for configuration: SelectPlaceIntent, in context: Context) async -> Timeline<WidgetEntry> {
        let store = WidgetStore.shared
        let place = Self.resolve(configuration)
        let snapshot = await WidgetRepository().snapshot(for: place)

        var entries: [WidgetEntry] = []
        let now = Date()

        if let snapshot {
            entries.append(makeEntry(for: place, snapshot: snapshot, date: now))
            for hour in snapshot.upcoming(from: now, count: 6) {
                entries.append(makeEntry(for: place, snapshot: snapshot, date: hour.time))
            }
        } else {
            entries.append(WidgetEntry(date: now, place: place, hour: nil, hours: [], range: nil))
        }

        // No data yet (offline, first run): retry soon instead of waiting the full cache window.
        let next = now.addingTimeInterval(snapshot == nil ? 10 * 60 : WidgetConfig.cacheSeconds)
        return Timeline(entries: entries.isEmpty ? [.placeholder] : entries, policy: .after(next))
    }

    /// "Oma sijainti" follows the latest GPS fix. A chosen favorite keeps its saved coordinates.
    static func resolve(_ configuration: SelectPlaceIntent) -> WidgetPlace {
        let store = WidgetStore.shared
        guard let chosen = configuration.place else { return store.widgetPlace }
        if chosen.id == WidgetPlace.hereId {
            if let here = store.here { return here }
            return WidgetPlace(id: WidgetPlace.hereId, name: WidgetL10n.t("Oma sijainti", "Current location"), lat: chosen.lat, lon: chosen.lon, isHere: true)
        }
        if let match = store.favorites.first(where: { $0.id == chosen.id }) { return match }
        return WidgetPlace(id: chosen.id, name: chosen.name, lat: chosen.lat, lon: chosen.lon, isHere: false)
    }

    private func makeEntry(for place: WidgetPlace, snapshot: WidgetWeatherSnapshot?, date: Date) -> WidgetEntry {
        guard let snapshot else {
            return WidgetEntry(date: date, place: place, hour: nil, hours: [], range: nil)
        }
        return WidgetEntry(
            date: date,
            place: place,
            hour: snapshot.current(at: date),
            hours: snapshot.upcoming(from: date, count: 8),
            range: snapshot.tempRange
        )
    }
}

// MARK: - Home Screen Widget Views

struct SmallWidgetView: View {
    let entry: WidgetEntry

    private var icon: String { WidgetSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }
    private var temp: String { WidgetFinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        ZStack {
            ContainerRelativeShape()
                .fill(
                    LinearGradient(
                        colors: [Color(hex: "#0B1F3A"), Color(hex: "#102442")],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    )
                )

            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 4) {
                    if entry.place.isCurrentLocation {
                        Image(systemName: "location.fill").font(.caption2)
                    }
                    Text(entry.place.name)
                        .font(.caption.weight(.semibold))
                        .lineLimit(1)
                }
                .foregroundColor(.white.opacity(0.9))

                Spacer()

                HStack(alignment: .center, spacing: 6) {
                    Image(systemName: icon)
                        .symbolRenderingMode(.multicolor)
                        .font(.system(size: 32))
                    Text(temp)
                        .font(.system(size: 42, weight: .bold, design: .rounded))
                        .foregroundColor(.white)
                        .minimumScaleFactor(0.6)
                }

                Text(WidgetSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                    .font(.caption.weight(.medium))
                    .foregroundColor(.white.opacity(0.8))
            }
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
        .widgetURL(URL(string: "suomisaa://open"))
    }
}

struct MediumWidgetView: View {
    let entry: WidgetEntry

    private var icon: String { WidgetSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }
    private var temp: String { WidgetFinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        ZStack {
            ContainerRelativeShape()
                .fill(
                    LinearGradient(
                        colors: [Color(hex: "#0B1F3A"), Color(hex: "#102442")],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    )
                )

            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 4) {
                        if entry.place.isCurrentLocation {
                            Image(systemName: "location.fill").font(.caption2)
                        }
                        Text(entry.place.name)
                            .font(.subheadline.weight(.semibold))
                            .lineLimit(1)
                    }
                    .foregroundColor(.white.opacity(0.9))

                    HStack(alignment: .center, spacing: 6) {
                        Image(systemName: icon)
                            .symbolRenderingMode(.multicolor)
                            .font(.system(size: 36))
                        Text(temp)
                            .font(.system(size: 46, weight: .bold, design: .rounded))
                            .foregroundColor(.white)
                            .minimumScaleFactor(0.6)
                    }

                    Text(WidgetSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                        .font(.caption.weight(.medium))
                        .foregroundColor(.white.opacity(0.8))

                    if let hour = entry.hour {
                        Text("\(WidgetL10n.t("Tuntuu", "Feels")) \(WidgetFinnishFormat.temp(hour.feelsLikeC)) · \(WidgetFinnishFormat.wind(hour.windSpeedMs))")
                            .font(.caption2)
                            .foregroundColor(.white.opacity(0.7))
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                VStack(spacing: 4) {
                    ForEach(entry.hours.prefix(4)) { hour in
                        HStack(spacing: 4) {
                            Text(WidgetFinnishFormat.hour(hour.time))
                                .font(.system(.caption2, design: .rounded).monospacedDigit())
                                .frame(width: 20, alignment: .trailing)
                            Image(systemName: WidgetSymbolStyle.sfSymbol(hour.symbol))
                                .symbolRenderingMode(.multicolor)
                                .font(.caption2)
                            Text(WidgetFinnishFormat.temp(hour.temperatureC))
                                .font(.system(.caption, design: .rounded).weight(.semibold))
                                .frame(width: 32, alignment: .trailing)
                        }
                        .foregroundColor(.white.opacity(0.9))
                    }
                }
            }
            .padding(14)
        }
        .widgetURL(URL(string: "suomisaa://open"))
    }
}

struct LargeWidgetView: View {
    let entry: WidgetEntry

    private var icon: String { WidgetSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }
    private var temp: String { WidgetFinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        ZStack {
            ContainerRelativeShape()
                .fill(
                    LinearGradient(
                        colors: [Color(hex: "#0B1F3A"), Color(hex: "#102442")],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    )
                )

            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(spacing: 4) {
                            if entry.place.isCurrentLocation {
                                Image(systemName: "location.fill").font(.caption)
                            }
                            Text(entry.place.name)
                                .font(.headline)
                                .lineLimit(1)
                        }

                        HStack(alignment: .center, spacing: 8) {
                            Image(systemName: icon)
                                .symbolRenderingMode(.multicolor)
                                .font(.system(size: 44))
                            Text(temp)
                                .font(.system(size: 56, weight: .bold, design: .rounded))
                                .minimumScaleFactor(0.6)
                        }

                        Text(WidgetSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                            .font(.subheadline.weight(.medium))
                    }

                    Spacer()

                    if let hour = entry.hour {
                        VStack(alignment: .trailing, spacing: 4) {
                            DetailRow(icon: "thermometer.medium", label: WidgetL10n.t("Tuntuu", "Feels"), value: WidgetFinnishFormat.temp(hour.feelsLikeC))
                            DetailRow(icon: "wind", label: WidgetL10n.t("Tuuli", "Wind"), value: WidgetFinnishFormat.wind(hour.windSpeedMs))
                            DetailRow(icon: "drop.fill", label: WidgetL10n.t("Sade", "Rain"), value: WidgetFinnishFormat.percent(hour.precipitationProbability))
                        }
                    }
                }
                .foregroundColor(.white)

                Divider().background(Color.white.opacity(0.2))

                Text(WidgetL10n.t("Seuraavat tunnit", "Next hours"))
                    .font(.caption.weight(.semibold))
                    .foregroundColor(.white.opacity(0.7))

                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible()), GridItem(.flexible())], spacing: 8) {
                    ForEach(entry.hours.prefix(8)) { hour in
                        VStack(spacing: 2) {
                            Text(WidgetFinnishFormat.hour(hour.time))
                                .font(.system(.caption2, design: .rounded).monospacedDigit())
                            Image(systemName: WidgetSymbolStyle.sfSymbol(hour.symbol))
                                .symbolRenderingMode(.multicolor)
                                .font(.body)
                            Text(WidgetFinnishFormat.temp(hour.temperatureC))
                                .font(.system(.caption, design: .rounded).weight(.bold))
                            if hour.precipitationMm > 0.05 {
                                Text(WidgetFinnishFormat.mm(hour.precipitationMm))
                                    .font(.system(size: 9))
                                    .foregroundColor(.cyan)
                            }
                        }
                        .foregroundColor(.white.opacity(0.9))
                    }
                }
            }
            .padding(16)
        }
        .widgetURL(URL(string: "suomisaa://open"))
    }
}

struct DetailRow: View {
    let icon: String
    let label: String
    let value: String

    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: icon)
                .font(.caption2)
                .foregroundColor(.white.opacity(0.6))
            Text(value)
                .font(.system(.caption, design: .rounded).weight(.semibold))
        }
    }
}

// MARK: - Lock Screen Widget Views

struct LockScreenCircularView: View {
    let entry: WidgetEntry

    private var temp: String { WidgetFinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            Text(temp)
                .font(.system(size: 24, weight: .bold, design: .rounded))
                .minimumScaleFactor(0.6)
        }
        .widgetURL(URL(string: "suomisaa://open"))
    }
}

struct LockScreenRectangularView: View {
    let entry: WidgetEntry

    private var icon: String { WidgetSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }
    private var temp: String { WidgetFinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 3) {
                if entry.place.isCurrentLocation {
                    Image(systemName: "location.fill").font(.system(size: 10))
                }
                Text(entry.place.name)
                    .font(.headline)
                    .lineLimit(1)
            }
            .widgetAccentable()

            HStack(spacing: 6) {
                Image(systemName: icon).font(.system(size: 20, weight: .semibold))
                Text(temp).font(.system(size: 24, weight: .bold, design: .rounded))
                Text(WidgetSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                    .font(.footnote)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }

            if let hour = entry.hour {
                Text("\(WidgetL10n.t("Tuntuu", "Feels")) \(WidgetFinnishFormat.temp(hour.feelsLikeC)) · \(WidgetFinnishFormat.wind(hour.windSpeedMs))")
                    .font(.footnote)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(URL(string: "suomisaa://open"))
    }
}

struct LockScreenInlineView: View {
    let entry: WidgetEntry

    private var icon: String { WidgetSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }
    private var temp: String { WidgetFinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        ViewThatFits {
            Text("\(Image(systemName: icon)) \(temp) \(entry.place.name)")
            Text("\(Image(systemName: icon)) \(temp)")
        }
        .widgetURL(URL(string: "suomisaa://open"))
    }
}

// MARK: - Main Widget View

struct SuomisaaWidgetView: View {
    @Environment(\.widgetFamily) var family
    let entry: WidgetEntry

    var body: some View {
        Group {
            switch family {
            case .systemSmall:
                SmallWidgetView(entry: entry)
            case .systemMedium:
                MediumWidgetView(entry: entry)
            case .systemLarge:
                LargeWidgetView(entry: entry)
            case .accessoryCircular:
                LockScreenCircularView(entry: entry)
            case .accessoryRectangular:
                LockScreenRectangularView(entry: entry)
            case .accessoryInline:
                LockScreenInlineView(entry: entry)
            default:
                SmallWidgetView(entry: entry)
            }
        }
        .modifier(ContainerBackgroundModifier())
    }
}

private struct ContainerBackgroundModifier: ViewModifier {
    @Environment(\.widgetFamily) var family

    func body(content: Content) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            if family == .accessoryCircular || family == .accessoryRectangular || family == .accessoryInline {
                content.containerBackground(for: .widget) { Color.clear }
            } else {
                content.containerBackground(for: .widget) {
                    LinearGradient(
                        colors: [Color(hex: "#0B1F3A"), Color(hex: "#102442")],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    )
                }
            }
        } else {
            content
        }
    }
}

// MARK: - Widget Definition

struct SuomisaaWidget: Widget {
    let kind: String = WidgetConfig.widgetKind

    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: kind, intent: SelectPlaceIntent.self, provider: WidgetProvider()) { entry in
            SuomisaaWidgetView(entry: entry)
        }
        .configurationDisplayName(WidgetL10n.t("Suomisää", "Suomisää"))
        .description(LocalizedStringResource(stringLiteral: WidgetL10n.t("Lämpötila ja sääennuste kotinäytölle ja lukitusnäytölle.", "Temperature and forecast for the Home Screen and Lock Screen.")))
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .systemLarge,
            .accessoryCircular,
            .accessoryRectangular,
            .accessoryInline
        ])
    }
}

// MARK: - Control Center / Lock Screen control (iOS 18, this extension's minimum)

struct OpenSuomisaaIntent: AppIntent {
    static var title: LocalizedStringResource = "Avaa Suomisää"
    static var description: IntentDescription = IntentDescription("Avaa Suomisää-sovelluksen.")
    static var openAppWhenRun: Bool = true

    func perform() async throws -> some IntentResult {
        return .result()
    }
}

private func controlStatus() -> (temp: String, name: String, symbol: String) {
    let store = WidgetStore.shared
    let place = store.widgetPlace
    let hour = store.snapshot(for: place)?.current()
    let temp = WidgetFinnishFormat.temp(hour?.temperatureC)
    let symbol = WidgetSymbolStyle.sfSymbol(hour?.symbol ?? "unknown")
    return (temp, place.name, symbol)
}

struct SuomisaaControlWidget: ControlWidget {
    static let kind = "SuomisaaControl"

    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: Self.kind) {
            ControlWidgetButton(action: OpenSuomisaaIntent()) {
                let status = controlStatus()
                Label("\(status.temp) \(status.name)", systemImage: status.symbol)
            }
        }
        .displayName(LocalizedStringResource(stringLiteral: WidgetL10n.t("Suomisää", "Suomisää")))
        .description(LocalizedStringResource(stringLiteral: WidgetL10n.t("Lämpötila ja paikka. Napautus avaa sovelluksen.", "Temperature and place. Tap to open the app.")))
    }
}

struct SuomisaaControlTempOnly: ControlWidget {
    static let kind = "SuomisaaControlTemp"

    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: Self.kind) {
            ControlWidgetButton(action: OpenSuomisaaIntent()) {
                let status = controlStatus()
                Label(status.temp, systemImage: status.symbol)
            }
        }
        .displayName(LocalizedStringResource(stringLiteral: WidgetL10n.t("Suomisää lämpötila", "Suomisää temperature")))
        .description(LocalizedStringResource(stringLiteral: WidgetL10n.t("Lämpötila ohjauskeskuksessa ja lukitusnäytöllä.", "Temperature in Control Center and on the Lock Screen.")))
    }
}

// MARK: - Widget Bundle

@main
struct SuomisaaWidgetBundle: WidgetBundle {
    var body: some Widget {
        SuomisaaWidget()
        SuomisaaControlWidget()
        SuomisaaControlTempOnly()
    }
}

// MARK: - Color Extension

extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)
        let a, r, g, b: UInt64
        switch hex.count {
        case 3: (a, r, g, b) = (255, (int >> 8) * 17, (int >> 4 & 0xF) * 17, (int & 0xF) * 17)
        case 6: (a, r, g, b) = (255, int >> 16, int >> 8 & 0xFF, int & 0xFF)
        case 8: (a, r, g, b) = (int >> 24, int >> 16 & 0xFF, int >> 8 & 0xFF, int & 0xFF)
        default: (a, r, g, b) = (255, 0, 0, 0)
        }
        self.init(.sRGB, red: Double(r) / 255, green: Double(g) / 255, blue: Double(b) / 255, opacity: Double(a) / 255)
    }
}
