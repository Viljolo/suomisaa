// Suomisää for Apple Watch — ultra-simple glanceable weather. No radar by design.
// Minimum: watchOS 9.0 (Apple Watch Series 4 / SE 1st gen and newer).

import SwiftUI
import WidgetKit

@main
struct SuomisaaWatchApp: App {
    @StateObject private var model = WatchWeatherModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            PlacePagerView()
                .environmentObject(model)
                .onOpenURL { _ in model.refreshVisible() } // complication tap
        }
        .onChange(of: scenePhase) { phase in
            if phase == .active { model.refreshVisible() }
        }
    }
}
