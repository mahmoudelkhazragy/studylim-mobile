const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Each file runs when it is first used, not all of them while the app opens (staff screens, PDF, QR, contracts).
config.transformer.getTransformOptions = async () => ({ transform: { experimentalImportSupport: true, inlineRequires: true } });

module.exports = config;
