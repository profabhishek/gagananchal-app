// Google login is for Android only, so its library is left out of the iPhone app.
module.exports = {
  dependencies: {
    '@react-native-google-signin/google-signin': { platforms: { ios: null } },
  },
};
