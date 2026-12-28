// A cloud build without a server address would produce an app that cannot do anything, so stop it early.
const { existsSync } = require('node:fs');

module.exports = ({ config }) => {
  const url = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (process.env.EAS_BUILD === 'true' && !url.startsWith('https://')) {
    throw new Error('Set EXPO_PUBLIC_API_URL to your https:// backend address before building');
  }
  // Same for the Firebase settings: without them nobody could sign in.
  const file = { android: 'google-services.json', ios: 'GoogleService-Info.plist' }[process.env.EAS_BUILD_PLATFORM];
  if (file && !existsSync(file)) {
    throw new Error(`Download ${file} from the Firebase console into the linelekunda folder and commit it before building`);
  }
  return config;
};
