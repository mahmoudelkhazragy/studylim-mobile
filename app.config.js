// Dynamic config: enables Firebase (Android push) only when CI provides google-services.json.
const fs = require('fs');
const path = require('path');

// Filled from expo.dev → project → Overview (ID) and the account name.
const EAS_PROJECT_ID = '35b5dd41-26b8-4488-822a-df871c9cd161';
const EAS_OWNER = 'mahmoudelkhazragys-team';
// The EAS project's slug (expo.dev requires the app config to match it).
const EAS_SLUG = 'mahmoud-elkhazragy';

module.exports = ({ config }) => {
  const raw = process.env.GOOGLE_SERVICES_JSON;
  let pushEnabled = false;
  if (raw && raw.trim().startsWith('{')) {
    const file = path.join(__dirname, 'google-services.json');
    fs.writeFileSync(file, raw);
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
    pushEnabled = true;
  }
  // EAS project (expo.dev). The id is public; set it here once the project exists.
  const projectId = process.env.EAS_PROJECT_ID || EAS_PROJECT_ID;
  return {
    ...config,
    ...(EAS_OWNER ? { owner: EAS_OWNER } : {}),
    ...(projectId && EAS_SLUG ? { slug: EAS_SLUG } : {}),
    updates: { ...(config.updates || {}), enabled: !!projectId, ...(projectId ? { url: `https://u.expo.dev/${projectId}`, checkAutomatically: 'ON_LOAD', requestHeaders: { 'expo-channel-name': 'production' } } : {}) },
    extra: { ...(config.extra || {}), androidPushEnabled: pushEnabled, ...(projectId ? { eas: { projectId } } : {}) },
  };
};
