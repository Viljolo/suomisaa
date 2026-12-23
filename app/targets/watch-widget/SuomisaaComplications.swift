// Watch face complications (WidgetKit accessory families, watchOS 9.0+).
// Extended with MANY variations — temperature is ALWAYS visible as a clear, legible number.
// Tapping any complication opens the Suomisää Watch app.

import SwiftUI
import WidgetKit

// MARK: - Timeline Entry

struct WeatherEntry: TimelineEntry {
    let date: Date
    let place: WatchPlace
    let hour: HourPoint?
    let hours: [HourPoint]
    let range: ClosedRange<Double>?

    static var placeholder: WeatherEntry {
        WeatherEntry(
            date: Date(),
            place: .fallback,
            hour: HourPoint(time: Date(), temperatureC: -3, symbol: "partly", precipitationMm: 0,
                           precipitationProbability: 10, windSpeedMs: 4, feelsLikeC: -8),
            hours: [
                HourPoint(time: Date().addingTimeInterval(3600), temperatureC: -2, symbol: "partly", precipitationMm: 0, precipitationProbability: 15, windSpeedMs: 5, feelsLikeC: -7),
                HourPoint(time: Date().addingTimeInterval(7200), temperatureC: -1, symbol: "cloudy", precipitationMm: 0.2, precipitationProbability: 30, windSpeedMs: 6, feelsLikeC: -6),
                HourPoint(time: Date().addingTimeInterval(10800), temperatureC: 0, symbol: "snow", precipitationMm: 1.2, precipitationProbability: 70, windSpeedMs: 7, feelsLikeC: -5),
                HourPoint(time: Date().addingTimeInterval(14400), temperatureC: 1, symbol: "cloudy", precipitationMm: 0.1, precipitationProbability: 20, windSpeedMs: 5, feelsLikeC: -3),
            ],
            range: -6...2
        )
    }
}

// MARK: - Timeline Provider

struct WeatherProvider: TimelineProvider {
    func placeholder(in context: Context) -> WeatherEntry { .placeholder }

    func getSnapshot(in context: Context, completion: @escaping (WeatherEntry) -> Void) {
        if context.isPreview { completion(.placeholder); return }
        let store = SharedStore.shared
        let place = store.complicationPlace
        if let snapshot = store.snapshot(for: place) {
            completion(Self.makeEntry(for: place, snapshot: snapshot, date: Date()))
            return
        }
        // Nothing cached yet: fetch so the watch face shows a real temperature, not a dash.
        Task {
            let snapshot = await WeatherRepository().snapshot(for: place)
            completion(Self.makeEntry(for: place, snapshot: snapshot, date: Date()))
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WeatherEntry>) -> Void) {
        Task {
            let place = SharedStore.shared.complicationPlace
            let snapshot = await WeatherRepository().snapshot(for: place)
            var entries: [WeatherEntry] = []
            let now = Date()
            
            if let snapshot {
                entries.append(Self.makeEntry(for: place, snapshot: snapshot, date: now))
                for hour in snapshot.upcoming(from: now, count: 6) {
                    entries.append(Self.makeEntry(for: place, snapshot: snapshot, date: hour.time))
                }
            } else {
                entries.append(WeatherEntry(date: now, place: place, hour: nil, hours: [], range: nil))
            }
            
            // No data yet (offline, first run): retry soon instead of waiting the full cache window.
            let next = Date().addingTimeInterval(snapshot == nil ? 10 * 60 : SuomisaaConfig.cacheSeconds)
            completion(Timeline(entries: entries.isEmpty ? [.placeholder] : entries, policy: .after(next)))
        }
    }

    static func makeEntry(for place: WatchPlace, snapshot: WeatherSnapshot?, date: Date) -> WeatherEntry {
        guard let snapshot else {
            return WeatherEntry(date: date, place: place, hour: nil, hours: [], range: nil)
        }
        return WeatherEntry(
            date: date,
            place: place,
            hour: snapshot.current(at: date),
            hours: snapshot.upcoming(from: date, count: 6),
            range: snapshot.tempRange
        )
    }
}

// MARK: - Complication Views

/// 1. CIRCULAR: Big temperature only - large, legible number
struct CircularTempOnlyView: View {
    let entry: WeatherEntry

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            Text(FinnishFormat.temp(entry.hour?.temperatureC))
                .font(.system(size: 26, weight: .bold, design: .rounded))
                .minimumScaleFactor(0.5)
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 2. CIRCULAR: Temperature + small symbol
struct CircularTempSymbolView: View {
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Image(systemName: icon)
                    .font(.system(size: 14, weight: .semibold))
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 20, weight: .bold, design: .rounded))
                    .minimumScaleFactor(0.6)
            }
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 3. CIRCULAR: Temperature with gauge ring (min/max range)
struct CircularTempGaugeView: View {
    let entry: WeatherEntry

    var body: some View {
        if let temp = entry.hour?.temperatureC, let range = entry.range {
            Gauge(value: min(max(temp, range.lowerBound), range.upperBound), in: range) {
                Text("")
            } currentValueLabel: {
                Text(FinnishFormat.temp(temp))
                    .font(.system(size: 18, weight: .bold, design: .rounded))
            }
            .gaugeStyle(.accessoryCircular)
            .tint(Gradient(colors: [.cyan, .white, .yellow, .orange]))
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
        } else {
            CircularTempOnlyView(entry: entry)
        }
    }
}

/// 4. CIRCULAR: Temperature + rain probability
struct CircularTempRainView: View {
    let entry: WeatherEntry

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 20, weight: .bold, design: .rounded))
                    .minimumScaleFactor(0.6)
                HStack(spacing: 2) {
                    Image(systemName: "drop.fill")
                        .font(.system(size: 9))
                        .foregroundColor(.cyan)
                    Text(FinnishFormat.percent(entry.hour?.precipitationProbability) ?? "–")
                        .font(.system(size: 11, weight: .semibold))
                }
            }
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 5. CIRCULAR: Temperature + wind speed
struct CircularTempWindView: View {
    let entry: WeatherEntry

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 20, weight: .bold, design: .rounded))
                    .minimumScaleFactor(0.6)
                HStack(spacing: 2) {
                    Image(systemName: "wind")
                        .font(.system(size: 9))
                    Text("\(Int((entry.hour?.windSpeedMs ?? 0).rounded()))")
                        .font(.system(size: 11, weight: .semibold))
                }
            }
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 6. CIRCULAR: Feels-like temperature
struct CircularFeelsLikeView: View {
    let entry: WeatherEntry

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Text(L10n.t("Tuntuu", "Feels"))
                    .font(.system(size: 9, weight: .medium))
                Text(FinnishFormat.temp(entry.hour?.feelsLikeC))
                    .font(.system(size: 22, weight: .bold, design: .rounded))
                    .minimumScaleFactor(0.5)
            }
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 7. CORNER: Temperature with gauge (min/max)
struct CornerTempGaugeView: View {
    let entry: WeatherEntry

    var body: some View {
        Text(FinnishFormat.temp(entry.hour?.temperatureC))
            .font(.system(size: 20, weight: .bold, design: .rounded))
            .minimumScaleFactor(0.5)
            .widgetLabel {
                if let t = entry.hour?.temperatureC, let range = entry.range {
                    Gauge(value: min(max(t, range.lowerBound), range.upperBound), in: range) {
                        Text(FinnishFormat.temp(t))
                    } currentValueLabel: {
                        Text(FinnishFormat.temp(t))
                    } minimumValueLabel: {
                        Text(FinnishFormat.temp(range.lowerBound))
                    } maximumValueLabel: {
                        Text(FinnishFormat.temp(range.upperBound))
                    }
                    .tint(Gradient(colors: [.cyan, .yellow, .orange]))
                } else {
                    Text(WeatherSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                }
            }
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
    }
}

/// 8. CORNER: Temperature + place name
struct CornerTempPlaceView: View {
    let entry: WeatherEntry

    var body: some View {
        Text(FinnishFormat.temp(entry.hour?.temperatureC))
            .font(.system(size: 22, weight: .bold, design: .rounded))
            .minimumScaleFactor(0.5)
            .widgetLabel {
                Text("\(FinnishFormat.temp(entry.hour?.temperatureC)) \(entry.place.name)")
            }
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
    }
}

/// 9. CORNER: Temperature only (big bold number in label)
struct CornerTempOnlyView: View {
    let entry: WeatherEntry

    var body: some View {
        Text(FinnishFormat.temp(entry.hour?.temperatureC))
            .font(.system(size: 24, weight: .bold, design: .rounded))
            .widgetLabel {
                Text(WeatherSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
            }
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
    }
}

/// 10. CORNER: Temperature + wind
struct CornerTempWindView: View {
    let entry: WeatherEntry

    var body: some View {
        Text(FinnishFormat.temp(entry.hour?.temperatureC))
            .font(.system(size: 22, weight: .bold, design: .rounded))
            .minimumScaleFactor(0.5)
            .widgetLabel {
                Text("\(FinnishFormat.temp(entry.hour?.temperatureC)) · \(FinnishFormat.wind(entry.hour?.windSpeedMs))")
            }
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
    }
}

/// 11. RECTANGULAR: Full forecast with place, temp, symbol, details
struct RectangularFullView: View {
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 3) {
                if entry.place.isCurrentLocation {
                    Image(systemName: "location.fill").font(.system(size: 10))
                }
                Text(entry.place.name).font(.headline).lineLimit(1).widgetAccentable()
            }
            HStack(spacing: 6) {
                Image(systemName: icon).font(.system(size: 20, weight: .semibold))
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 24, weight: .bold, design: .rounded))
                Text(WeatherSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                    .font(.footnote).lineLimit(1).minimumScaleFactor(0.7)
            }
            Text("\(L10n.t("Tuntuu", "Feels")) \(FinnishFormat.temp(entry.hour?.feelsLikeC)) · \(L10n.t("Tuuli", "Wind")) \(FinnishFormat.wind(entry.hour?.windSpeedMs))")
                .font(.footnote).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 12. RECTANGULAR: Next hours list (temperature always visible)
struct RectangularHoursListView: View {
    let entry: WeatherEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 4) {
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 18, weight: .bold, design: .rounded))
                Image(systemName: WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown"))
                    .font(.system(size: 14, weight: .semibold))
                Spacer()
                Text(entry.place.name)
                    .font(.caption2)
                    .lineLimit(1)
            }
            .widgetAccentable()

            HStack(spacing: 3) {
                ForEach(entry.hours.prefix(4)) { hour in
                    VStack(spacing: 1) {
                        Text(FinnishFormat.hour(hour.time))
                            .font(.system(size: 9, design: .rounded).monospacedDigit())
                        Image(systemName: WeatherSymbolStyle.sfSymbol(hour.symbol))
                            .font(.system(size: 10))
                        Text(FinnishFormat.temp(hour.temperatureC))
                            .font(.system(size: 11, weight: .semibold, design: .rounded))
                    }
                    .frame(maxWidth: .infinity)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 13. RECTANGULAR: Temperature prominent with rain info
struct RectangularTempRainView: View {
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }

    var body: some View {
        HStack(spacing: 8) {
            VStack(alignment: .leading, spacing: 0) {
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 32, weight: .bold, design: .rounded))
                    .minimumScaleFactor(0.6)
                Text(entry.place.name)
                    .font(.caption2)
                    .lineLimit(1)
            }
            .widgetAccentable()

            VStack(alignment: .trailing, spacing: 2) {
                Image(systemName: icon)
                    .font(.system(size: 18, weight: .semibold))
                HStack(spacing: 2) {
                    Image(systemName: "drop.fill")
                        .font(.system(size: 10))
                        .foregroundColor(.cyan)
                    Text(FinnishFormat.percent(entry.hour?.precipitationProbability) ?? "–")
                        .font(.system(size: 12, weight: .semibold))
                }
                Text(FinnishFormat.mm(entry.hour?.precipitationMm ?? 0))
                    .font(.system(size: 10))
            }
        }
        .frame(maxWidth: .infinity)
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 14. RECTANGULAR: Compact temperature + wind + feels-like
struct RectangularCompactView: View {
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 6) {
                Text(FinnishFormat.temp(entry.hour?.temperatureC))
                    .font(.system(size: 26, weight: .bold, design: .rounded))
                Image(systemName: icon)
                    .font(.system(size: 18, weight: .semibold))
                Spacer()
            }
            .widgetAccentable()

            HStack(spacing: 8) {
                Label(FinnishFormat.temp(entry.hour?.feelsLikeC), systemImage: "thermometer.medium")
                Label(FinnishFormat.wind(entry.hour?.windSpeedMs), systemImage: "wind")
            }
            .font(.caption2)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 15. INLINE: Temperature + symbol + place
struct InlineFullView: View {
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }

    var body: some View {
        ViewThatFits {
            Text("\(Image(systemName: icon)) \(FinnishFormat.temp(entry.hour?.temperatureC)) \(entry.place.name)")
            Text("\(Image(systemName: icon)) \(FinnishFormat.temp(entry.hour?.temperatureC))")
            Text(FinnishFormat.temp(entry.hour?.temperatureC))
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

/// 16. INLINE: Temperature only
struct InlineTempOnlyView: View {
    let entry: WeatherEntry

    var body: some View {
        Text("\(L10n.t("Sää", "Weather")) \(FinnishFormat.temp(entry.hour?.temperatureC))")
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
    }
}

/// 17. INLINE: Temperature + feels-like
struct InlineTempFeelsView: View {
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }

    var body: some View {
        ViewThatFits {
            Text("\(Image(systemName: icon)) \(FinnishFormat.temp(entry.hour?.temperatureC)) (\(L10n.t("tuntuu", "feels")) \(FinnishFormat.temp(entry.hour?.feelsLikeC)))")
            Text("\(FinnishFormat.temp(entry.hour?.temperatureC)) \(L10n.t("tuntuu", "feels")) \(FinnishFormat.temp(entry.hour?.feelsLikeC))")
        }
        .widgetURL(URL(string: "suomisaa-watch://open"))
        .modifier(AccessoryBackground())
    }
}

// MARK: - Container Background Modifier

private struct AccessoryBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(watchOS 10.0, *) {
            content.containerBackground(for: .widget) { Color.clear }
        } else {
            content
        }
    }
}

// MARK: - Widget Definitions

/// Main complication with all families
@main
struct SuomisaaComplicationBundle: WidgetBundle {
    var body: some Widget {
        // Circular variants
        CircularTempOnly()
        CircularTempSymbol()
        CircularTempGauge()
        CircularTempRain()
        CircularTempWind()
        CircularFeelsLike()
        // Corner variants
        CornerTempGauge()
        CornerTempPlace()
        CornerTempOnly()
        CornerTempWind()
        // Rectangular variants
        RectangularFull()
        RectangularHoursList()
        RectangularTempRain()
        RectangularCompact()
        // Inline variants
        InlineFull()
        InlineTempOnly()
        InlineTempFeels()
    }
}

// Individual widget configurations with Finnish display names

struct CircularTempOnly: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCircularTempOnly", provider: WeatherProvider()) { entry in
            CircularTempOnlyView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Lämpötila", "Temperature"))
        .description(L10n.t("Iso, selkeä lämpötila.", "Large, clear temperature."))
        .supportedFamilies([.accessoryCircular])
    }
}

struct CircularTempSymbol: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCircularTempSymbol", provider: WeatherProvider()) { entry in
            CircularTempSymbolView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Lämpötila ja sääkuvake", "Temperature and weather icon"))
        .description(L10n.t("Lämpötila sääsymbolin kanssa.", "Temperature with the weather symbol."))
        .supportedFamilies([.accessoryCircular])
    }
}

struct CircularTempGauge: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCircularTempGauge", provider: WeatherProvider()) { entry in
            CircularTempGaugeView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Lämpötila mittarilla", "Temperature with gauge"))
        .description(L10n.t("Lämpötila min/max-mittarilla.", "Temperature with a min/max gauge."))
        .supportedFamilies([.accessoryCircular])
    }
}

struct CircularTempRain: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCircularTempRain", provider: WeatherProvider()) { entry in
            CircularTempRainView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Lämpötila ja sade", "Temperature and rain"))
        .description(L10n.t("Lämpötila ja sateen todennäköisyys.", "Temperature and chance of rain."))
        .supportedFamilies([.accessoryCircular])
    }
}

struct CircularTempWind: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCircularTempWind", provider: WeatherProvider()) { entry in
            CircularTempWindView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Lämpötila ja tuuli", "Temperature and wind"))
        .description(L10n.t("Lämpötila ja tuulen nopeus.", "Temperature and wind speed."))
        .supportedFamilies([.accessoryCircular])
    }
}

struct CircularFeelsLike: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCircularFeelsLike", provider: WeatherProvider()) { entry in
            CircularFeelsLikeView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Tuntuu kuin", "Feels like"))
        .description(L10n.t("Tuntuva lämpötila.", "Feels-like temperature."))
        .supportedFamilies([.accessoryCircular])
    }
}

struct CornerTempGauge: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCornerTempGauge", provider: WeatherProvider()) { entry in
            CornerTempGaugeView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Kulma: lämpötila mittarilla", "Corner: temperature gauge"))
        .description(L10n.t("Sääkuvake ja lämpötilamittari.", "Weather icon and temperature gauge."))
        .supportedFamilies([.accessoryCorner])
    }
}

struct CornerTempPlace: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCornerTempPlace", provider: WeatherProvider()) { entry in
            CornerTempPlaceView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Kulma: lämpötila ja paikka", "Corner: temperature and place"))
        .description(L10n.t("Sääkuvake, lämpötila ja paikan nimi.", "Weather icon, temperature and place name."))
        .supportedFamilies([.accessoryCorner])
    }
}

struct CornerTempOnly: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCornerTempOnly", provider: WeatherProvider()) { entry in
            CornerTempOnlyView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Kulma: vain lämpötila", "Corner: temperature only"))
        .description(L10n.t("Iso lämpötila kulmasijaintiin.", "Large temperature for the corner."))
        .supportedFamilies([.accessoryCorner])
    }
}

struct CornerTempWind: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaCornerTempWind", provider: WeatherProvider()) { entry in
            CornerTempWindView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Kulma: lämpötila ja tuuli", "Corner: temperature and wind"))
        .description(L10n.t("Sääkuvake, lämpötila ja tuuli.", "Weather icon, temperature and wind."))
        .supportedFamilies([.accessoryCorner])
    }
}

struct RectangularFull: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaRectangularFull", provider: WeatherProvider()) { entry in
            RectangularFullView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Suorakaide: täysi", "Rectangle: full"))
        .description(L10n.t("Paikka, lämpötila, sää ja lisätiedot.", "Place, temperature, weather and details."))
        .supportedFamilies([.accessoryRectangular])
    }
}

struct RectangularHoursList: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaRectangularHoursList", provider: WeatherProvider()) { entry in
            RectangularHoursListView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Suorakaide: tunnit", "Rectangle: hours"))
        .description(L10n.t("Lämpötila ja seuraavat tunnit.", "Temperature and the next hours."))
        .supportedFamilies([.accessoryRectangular])
    }
}

struct RectangularTempRain: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaRectangularTempRain", provider: WeatherProvider()) { entry in
            RectangularTempRainView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Suorakaide: lämpötila ja sade", "Rectangle: temperature and rain"))
        .description(L10n.t("Iso lämpötila ja sadetiedot.", "Large temperature and rain details."))
        .supportedFamilies([.accessoryRectangular])
    }
}

struct RectangularCompact: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaRectangularCompact", provider: WeatherProvider()) { entry in
            RectangularCompactView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Suorakaide: kompakti", "Rectangle: compact"))
        .description(L10n.t("Lämpötila, tuntuva ja tuuli.", "Temperature, feels-like and wind."))
        .supportedFamilies([.accessoryRectangular])
    }
}

struct InlineFull: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaInlineFull", provider: WeatherProvider()) { entry in
            InlineFullView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Rivi: täysi", "Inline: full"))
        .description(L10n.t("Sääkuvake, lämpötila ja paikka.", "Weather icon, temperature and place."))
        .supportedFamilies([.accessoryInline])
    }
}

struct InlineTempOnly: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaInlineTempOnly", provider: WeatherProvider()) { entry in
            InlineTempOnlyView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Rivi: vain lämpötila", "Inline: temperature only"))
        .description(L10n.t("Teksti ja lämpötila.", "Text and temperature."))
        .supportedFamilies([.accessoryInline])
    }
}

struct InlineTempFeels: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "SuomisaaInlineTempFeels", provider: WeatherProvider()) { entry in
            InlineTempFeelsView(entry: entry)
        }
        .configurationDisplayName(L10n.t("Rivi: lämpötila ja tuntuu", "Inline: temperature and feels-like"))
        .description(L10n.t("Lämpötila ja tuntuva lämpötila.", "Temperature and feels-like temperature."))
        .supportedFamilies([.accessoryInline])
    }
}
