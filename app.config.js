// Dynamic config: enables Firebase (Android push) only when CI provides google-services.json.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const raw = process.env.GOOGLE_SERVICES_JSON;
  let pushEnabled = false;
  if (raw && raw.trim().startsWith('{')) {
    const file = path.join(__dirname, 'google-services.json');
    fs.writeFileSync(file, raw);
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
    pushEnabled = true;
  }
  return {
    ...config,
    extra: { ...(config.extra || {}), androidPushEnabled: pushEnabled },
  };
};
