// Watch face complications (WidgetKit accessory families, watchOS 9.0+).
// Tapping any complication opens the Suomisää Watch app.

import SwiftUI
import WidgetKit

struct WeatherEntry: TimelineEntry {
    let date: Date
    let place: WatchPlace
    let hour: HourPoint?
    let range: ClosedRange<Double>?

    static var placeholder: WeatherEntry {
        WeatherEntry(date: Date(), place: .fallback,
                     hour: HourPoint(time: Date(), temperatureC: -3, symbol: "partly", precipitationMm: 0,
                                     precipitationProbability: 10, windSpeedMs: 4, feelsLikeC: -8),
                     range: -6...(-1))
    }
}

struct WeatherProvider: TimelineProvider {
    func placeholder(in context: Context) -> WeatherEntry { .placeholder }

    func getSnapshot(in context: Context, completion: @escaping (WeatherEntry) -> Void) {
        if context.isPreview { completion(.placeholder); return }
        let store = SharedStore.shared
        let place = store.complicationPlace
        completion(Self.entries(for: place, snapshot: store.snapshot(for: place)).first ?? .placeholder)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WeatherEntry>) -> Void) {
        Task {
            let place = SharedStore.shared.complicationPlace
            let snapshot = await WeatherRepository().snapshot(for: place)
            let entries = Self.entries(for: place, snapshot: snapshot)
            let next = Date().addingTimeInterval(SuomisaaConfig.cacheSeconds)
            completion(Timeline(entries: entries.isEmpty ? [.placeholder] : entries, policy: .after(next)))
        }
    }

    /// One entry per forecast hour so the complication stays correct between network refreshes.
    static func entries(for place: WatchPlace, snapshot: WeatherSnapshot?) -> [WeatherEntry] {
        guard let snapshot else { return [WeatherEntry(date: Date(), place: place, hour: nil, range: nil)] }
        let now = Date()
        var result: [WeatherEntry] = []
        if let current = snapshot.current(at: now) {
            result.append(WeatherEntry(date: now, place: place, hour: current, range: snapshot.tempRange))
        }
        for hour in snapshot.upcoming(from: now, count: 6) {
            result.append(WeatherEntry(date: hour.time, place: place, hour: hour, range: snapshot.tempRange))
        }
        return result
    }
}

struct ComplicationView: View {
    @Environment(\.widgetFamily) private var family
    let entry: WeatherEntry

    private var icon: String { WeatherSymbolStyle.sfSymbol(entry.hour?.symbol ?? "unknown") }
    private var temp: String { FinnishFormat.temp(entry.hour?.temperatureC) }

    var body: some View {
        content
            .widgetURL(URL(string: "suomisaa-watch://open"))
            .modifier(AccessoryBackground())
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular: circular
        case .accessoryCorner: corner
        case .accessoryRectangular: rectangular
        case .accessoryInline: inline
        default: circular
        }
    }

    private var circular: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: 0) {
                Image(systemName: icon).font(.system(size: 15, weight: .semibold))
                Text(temp).font(.system(size: 19, weight: .semibold, design: .rounded))
                    .minimumScaleFactor(0.6)
            }
        }
    }

    private var corner: some View {
        Image(systemName: icon)
            .font(.system(size: 22, weight: .semibold))
            .widgetLabel {
                if let t = entry.hour?.temperatureC, let range = entry.range {
                    Gauge(value: min(max(t, range.lowerBound), range.upperBound), in: range) {
                        Text(temp)
                    } currentValueLabel: {
                        Text(temp)
                    } minimumValueLabel: {
                        Text(FinnishFormat.temp(range.lowerBound))
                    } maximumValueLabel: {
                        Text(FinnishFormat.temp(range.upperBound))
                    }
                    .tint(Gradient(colors: [.cyan, .yellow, .orange]))
                } else {
                    Text("\(temp) \(entry.place.name)")
                }
            }
    }

    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            HStack(spacing: 3) {
                if entry.place.isCurrentLocation {
                    Image(systemName: "location.fill").font(.system(size: 10))
                }
                Text(entry.place.name).font(.headline).lineLimit(1).widgetAccentable()
            }
            HStack(spacing: 6) {
                Image(systemName: icon).font(.system(size: 20, weight: .semibold))
                Text(temp).font(.system(size: 24, weight: .semibold, design: .rounded))
                Text(WeatherSymbolStyle.finnish(entry.hour?.symbol ?? "unknown"))
                    .font(.footnote).lineLimit(1).minimumScaleFactor(0.7)
            }
            Text(detail).font(.footnote).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var detail: String {
        guard let hour = entry.hour else { return "Avaa Suomisää" }
        return "Tuuli \(FinnishFormat.wind(hour.windSpeedMs)) · \(FinnishFormat.mm(hour.precipitationMm))"
    }

    private var inline: some View {
        ViewThatFits {
            Text("\(Image(systemName: icon)) \(temp) \(entry.place.name)")
            Text("\(Image(systemName: icon)) \(temp)")
        }
    }
}

/// watchOS 10+ requires containerBackground for widgets; watchOS 9 has no such API.
private struct AccessoryBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(watchOS 10.0, *) {
            content.containerBackground(for: .widget) { Color.clear }
        } else {
            content
        }
    }
}

@main
struct SuomisaaComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: SuomisaaConfig.widgetKind, provider: WeatherProvider()) { entry in
            ComplicationView(entry: entry)
        }
        .configurationDisplayName("Suomisää")
        .description("Lämpötila ja sää kellotaululla.")
        .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryRectangular, .accessoryInline])
    }
}
