/**
 * Adds to app.json what depends on this computer:
 *  - google-services.json (Firebase, needed for notifications on Android) when the file is here
 *  - GGN_API_URL / GGN_FORM_API_URL: other server addresses, for local testing
 */
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  if (fs.existsSync(path.join(__dirname, 'google-services.json'))) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  } else if (process.env.EAS_BUILD_PLATFORM === 'android') {
    console.warn('google-services.json is missing: notifications will not work in this Android build.');
  }
  const { GGN_API_URL, GGN_FORM_API_URL } = process.env;
  config.extra = {
    ...config.extra,
    ...(GGN_API_URL ? { apiUrl: GGN_API_URL } : {}),
    ...(GGN_FORM_API_URL ? { formApiUrl: GGN_FORM_API_URL } : {}),
  };
  return config;
};
