import CoreLocation
import Foundation

/// One-shot location with a timeout and last-known fallback (same flow as the iPhone fix in 1.0.2).
final class WatchLocationProvider: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var continuation: CheckedContinuation<CLLocation?, Never>?
    private var timeoutTask: Task<Void, Never>?

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
    }

    func currentPlace() async -> WatchPlace? {
        guard let location = await requestLocation() else { return nil }
        let name = await reverseGeocode(location) ?? SuomisaaConfig.defaultPlaceName
        return WatchPlace(id: WatchPlace.hereId, name: name,
                          lat: location.coordinate.latitude, lon: location.coordinate.longitude, isHere: true)
    }

    private func requestLocation() async -> CLLocation? {
        await withCheckedContinuation { (cont: CheckedContinuation<CLLocation?, Never>) in
            DispatchQueue.main.async {
                if self.continuation != nil { cont.resume(returning: self.manager.location); return }
                self.continuation = cont
                switch self.manager.authorizationStatus {
                case .notDetermined:
                    self.manager.requestWhenInUseAuthorization()
                case .denied, .restricted:
                    self.finish(nil)
                    return
                default:
                    self.manager.requestLocation()
                }
                self.timeoutTask = Task { [weak self] in
                    try? await Task.sleep(nanoseconds: 9_000_000_000)
                    await MainActor.run { self?.finish(self?.manager.location) }
                }
            }
        }
    }

    private func finish(_ location: CLLocation?) {
        timeoutTask?.cancel()
        timeoutTask = nil
        continuation?.resume(returning: location)
        continuation = nil
    }

    private func reverseGeocode(_ location: CLLocation) async -> String? {
        let marks = try? await CLGeocoder().reverseGeocodeLocation(location, preferredLocale: Locale(identifier: "fi_FI"))
        guard let mark = marks?.first else { return nil }
        // "Kivikko" is more useful on a tiny screen than "Kivikko, Helsinki".
        return mark.subLocality ?? mark.locality ?? mark.name
    }

    // MARK: CLLocationManagerDelegate

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard continuation != nil else { return }
        switch manager.authorizationStatus {
        case .authorizedWhenInUse, .authorizedAlways: manager.requestLocation()
        case .denied, .restricted: finish(nil)
        default: break
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        finish(locations.last)
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        finish(manager.location)
    }
}
