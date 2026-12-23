/**
 * Expo config plugin: adds Google's "Android developer verification" proof to the app.
 *
 * Play Console (Android developer verification -> Register package name) asks you to sign an APK that
 * contains a file named assets/adi-registration.properties holding an account-specific snippet.
 *
 * Put that snippet (one line, copied from Play Console) into  android-assets/adi-registration.properties
 * in this project. If the file is missing, this plugin does nothing, so normal builds are not affected.
 * The snippet is an identifier, not a secret, and ends up inside the APK anyway.
 */
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

module.exports = function withAdiRegistration(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const src = path.join(cfg.modRequest.projectRoot, 'android-assets', 'adi-registration.properties');
      if (!fs.existsSync(src)) return cfg;
      const text = fs.readFileSync(src, 'utf8').trim();
      if (!text) return cfg;
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'assets');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'adi-registration.properties'), text + '\n');
      return cfg;
    },
  ]);
};
