// expo-share-intent adds the App Group again even when app.json already lists it; Xcode rejects nothing,
// but keep the entitlements clean (one entry per group).
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withDedupedAppGroups(config) {
  return withEntitlementsPlist(config, (c) => {
    const key = 'com.apple.security.application-groups';
    if (Array.isArray(c.modResults[key])) c.modResults[key] = [...new Set(c.modResults[key])];
    return c;
  });
};
