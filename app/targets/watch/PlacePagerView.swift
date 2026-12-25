import SwiftUI

/// Digital Crown / swipe between "Oma sijainti" and the favorites synced from the iPhone.
struct PlacePagerView: View {
    @EnvironmentObject private var model: WatchWeatherModel

    var body: some View {
        TabView(selection: $model.selectedId) {
            ForEach(model.places) { place in
                PlaceWeatherView(place: place,
                                 snapshot: model.snapshots[place.id],
                                 loading: model.loading.contains(place.id))
                    .tag(place.id)
            }
        }
        .modifier(CrownPagingStyle())
    }
}

/// watchOS 10+: vertical pages driven by the Digital Crown. watchOS 9: horizontal swipe pages.
private struct CrownPagingStyle: ViewModifier {
    func body(content: Content) -> some View {
        if #available(watchOS 10.0, *) {
            content.tabViewStyle(.verticalPage)
        } else {
            content.tabViewStyle(.page)
        }
    }
}

struct PlaceWeatherView: View {
    let place: WatchPlace
    let snapshot: WeatherSnapshot?
    let loading: Bool

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 6) {
                header
                if let snapshot, let now = snapshot.current() {
                    current(now)
                    Divider()
                    ForEach(snapshot.upcoming(count: 6)) { hour in
                        HourRow(hour: hour)
                    }
                    Text("\(snapshot.source) · CC BY 4.0 · \(FinnishFormat.clock(snapshot.updatedAt))")
                        .font(.footnote)
                        .foregroundColor(.secondary)
                        .padding(.top, 4)
                } else if loading {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 20)
                } else {
                    Text(L10n.t("Säätietoja ei saatu. Yritä hetken päästä uudelleen.", "Weather could not be loaded. Try again in a moment."))
                        .font(.body)
                        .padding(.top, 12)
                }
            }
            .padding(.horizontal, 4)
        }
    }

    private var header: some View {
        HStack(spacing: 4) {
            if place.isCurrentLocation {
                Image(systemName: "location.fill").font(.caption2)
            }
            Text(place.name)
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }

    private func current(_ now: HourPoint) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .center, spacing: 8) {
                Image(systemName: WeatherSymbolStyle.sfSymbol(now.symbol))
                    .symbolRenderingMode(.multicolor)
                    .font(.system(size: 34))
                Text(FinnishFormat.temp(now.temperatureC))
                    .font(.system(size: 46, weight: .semibold, design: .rounded))
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
            }
            Text(WeatherSymbolStyle.finnish(now.symbol))
                .font(.body)
            Text("\(L10n.t("Tuntuu", "Feels")) \(FinnishFormat.temp(now.feelsLikeC)) · \(L10n.t("Tuuli", "Wind")) \(FinnishFormat.wind(now.windSpeedMs))")
                .font(.footnote)
        }
    }
}

private struct HourRow: View {
    let hour: HourPoint

    var body: some View {
        HStack(spacing: 6) {
            Text(FinnishFormat.hour(hour.time))
                .font(.system(.body, design: .rounded).monospacedDigit())
                .frame(width: 26, alignment: .leading)
            Image(systemName: WeatherSymbolStyle.sfSymbol(hour.symbol))
                .symbolRenderingMode(.multicolor)
                .frame(width: 24)
            Text(FinnishFormat.temp(hour.temperatureC))
                .font(.system(.body, design: .rounded).weight(.semibold))
                .frame(width: 38, alignment: .trailing)
            Spacer(minLength: 2)
            Text(rainText)
                .font(.footnote)
                .foregroundColor(hour.precipitationMm > 0 ? .cyan : .secondary)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
    }

    private var rainText: String {
        if hour.precipitationMm > 0 { return FinnishFormat.mm(hour.precipitationMm) }
        return FinnishFormat.percent(hour.precipitationProbability) ?? FinnishFormat.mm(0)
    }
}
