Pod::Spec.new do |s|
  s.name           = 'SuomisaaWatchSync'
  s.version        = '1.0.0'
  s.summary        = 'Sends Suomisää favorites and forecast snapshots to the Apple Watch app.'
  s.description    = 'Local Expo module wrapping WCSession.updateApplicationContext.'
  s.author         = 'Leap Laboratory'
  s.homepage       = 'https://github.com/Viljolo/suomisaa'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'WatchConnectivity', 'WidgetKit'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files   = '**/*.{h,m,swift}'
end
