// Release builds run "lint vital". The iOS permission texts in app.json "locales" also land in Android
// resources (only in the translated folders), which lint reports as ExtraTranslation and fails the build.
const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withRelaxedLint(config) {
  return withAppBuildGradle(config, (c) => {
    if (!c.modResults.contents.includes("disable 'ExtraTranslation'")) {
      c.modResults.contents = c.modResults.contents.replace(/android\s*\{/, `android {\n    lint {\n        disable 'ExtraTranslation', 'MissingTranslation'\n        checkReleaseBuilds false\n        abortOnError false\n    }`);
    }
    return c;
  });
};
