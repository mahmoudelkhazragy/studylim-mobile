/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'widget',
  name: 'StudyLimWidget',
  displayName: 'StudyLim',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  colors: {
    $accent: '#FDCA15',
    $widgetBackground: '#006E7B',
  },
  entitlements: {
    'com.apple.security.application-groups': ['group.com.studylim.app'],
  },
});
