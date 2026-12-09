import Foundation
import SwiftUI
import WidgetKit

@MainActor
final class WatchWeatherModel: ObservableObject {
    @Published private(set) var places: [WatchPlace] = []
    @Published private(set) var snapshots: [String: WeatherSnapshot] = [:]
    @Published private(set) var loading: Set<String> = []
    @Published var selectedId: String = WatchPlace.hereId {
        didSet {
            guard oldValue != selectedId else { return }
            store.selectedId = selectedId
            refresh(id: selectedId)
            WidgetCenter.shared.reloadTimelines(ofKind: SuomisaaConfig.widgetKind)
        }
    }

    private let store = SharedStore.shared
    private let repository = WeatherRepository()
    private let location = WatchLocationProvider()
    private lazy var phone = PhoneSyncReceiver { [weak self] payload in
        Task { @MainActor in self?.apply(payload) }
    }

    init() {
        reloadPlaces()
        if let id = store.selectedId, places.contains(where: { $0.id == id }) { selectedId = id }
        for place in places { snapshots[place.id] = store.snapshot(for: place) }
        phone.activate()
        locate()
    }

    private func reloadPlaces() {
        places = [store.here ?? .fallback] + store.favorites.filter { !$0.isCurrentLocation }
    }

    private func apply(_ payload: PhonePayload) {
        store.apply(payload)
        reloadPlaces()
        for place in places { snapshots[place.id] = store.snapshot(for: place) }
        if !places.contains(where: { $0.id == selectedId }) { selectedId = WatchPlace.hereId }
        WidgetCenter.shared.reloadTimelines(ofKind: SuomisaaConfig.widgetKind)
        refreshVisible()
    }

    func locate() {
        Task {
            guard let here = await location.currentPlace() else {
                refreshVisible()
                return
            }
            store.here = here
            reloadPlaces()
            refresh(id: WatchPlace.hereId)
        }
    }

    func refreshVisible() { refresh(id: selectedId) }

    func refresh(id: String) {
        guard let place = places.first(where: { $0.id == id }), !loading.contains(id) else { return }
        loading.insert(id)
        Task {
            let snap = await repository.snapshot(for: place)
            loading.remove(id)
            if let snap {
                snapshots[id] = snap
                if id == selectedId || id == store.complicationPlace.id {
                    WidgetCenter.shared.reloadTimelines(ofKind: SuomisaaConfig.widgetKind)
                }
            }
        }
    }
}
