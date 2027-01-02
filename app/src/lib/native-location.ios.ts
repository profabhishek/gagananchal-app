// iPhone readers are never asked for their location, so the library is not part of the iPhone app
// (package.json → expo.autolinking.ios.exclude). Nothing here is called: LOCATION_REQUIRED is false on iPhone.
export default {} as typeof import('expo-location');
