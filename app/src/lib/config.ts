import Constants from 'expo-constants';

type Extra = { apiUrl?: string; websiteUrl?: string; privacyUrl?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** Backend API base, set in app.json → expo.extra.apiUrl. */
export const API_URL = (extra.apiUrl ?? 'https://iccr.gov.in/gagananchal-app/api/v1').replace(/\/$/, '');
export const WEBSITE_URL = extra.websiteUrl ?? 'https://iccr.gov.in/publication/gagananchal';
export const PRIVACY_URL = extra.privacyUrl ?? 'https://iccr.gov.in/privacy-policy';
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
