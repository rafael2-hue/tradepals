require 'json'

package = JSON.parse(File.read(File.join(__dir__, '..', 'package.json')))

Pod::Spec.new do |s|
  s.name           = 'PCMPlayer'
  s.version        = package['version']
  s.summary        = 'Native PCM audio streaming player for Expo'
  s.description    = 'Gapless PCM audio playback using AVAudioEngine with AVAudioSourceNode'
  s.author         = 'QuotePilot'
  s.homepage       = 'https://quotepilot.com'
  s.license        = 'MIT'
  s.platforms      = { ios: '15.0' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,mm,swift,cpp}'
end
