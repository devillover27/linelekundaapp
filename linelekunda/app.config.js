// A cloud build without a server address would produce an app that cannot do anything, so stop it early.
module.exports = ({ config }) => {
  const url = process.env.EXPO_PUBLIC_API_URL ?? '';
  if (process.env.EAS_BUILD === 'true' && !url.startsWith('https://')) {
    throw new Error('Set EXPO_PUBLIC_API_URL to your https:// backend address before building');
  }
  return config;
};
