import Constants from 'expo-constants';

type Extra = {
  apiUrl?: string;
  formApiUrl?: string;
  websiteUrl?: string;
  privacyUrl?: string;
  accountDeletionUrl?: string;
  iccrUrl?: string;
  meaUrl?: string;
  googleWebClientId?: string;
  contactEmail?: string;
};
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** Backend API base, set in app.json → expo.extra.apiUrl. */
export const API_URL = (extra.apiUrl ?? 'https://iccr.gov.in/gagananchal-app/api/v1').replace(/\/$/, '');
/** The Hindi scholars' information form portal (its JSON API for the Form tab). */
export const FORM_API_URL = (extra.formApiUrl ?? 'https://iccr.gov.in/gaganchal_form/api/').replace(/\/?$/, '/');
export const WEBSITE_URL = extra.websiteUrl ?? 'https://iccr.gov.in/publication/gagananchal';
export const PRIVACY_URL = extra.privacyUrl ?? 'https://iccr.gov.in/privacy-policy';
export const ACCOUNT_DELETION_URL = extra.accountDeletionUrl ?? 'https://iccr.gov.in/gagananchal-app/account-deletion';
export const ICCR_URL = extra.iccrUrl ?? 'https://iccr.gov.in/';
/** Shown in Profile; both app stores require a way to contact the publisher. */
export const CONTACT_EMAIL = extra.contactEmail ?? 'po-egit@iccr.gov.in';
export const MEA_URL = extra.meaUrl ?? 'https://www.mea.gov.in/';
/** OAuth "Web application" client ID from Google Cloud (Android sign-in returns a token for it). Empty = Google button hidden. */
export const GOOGLE_WEB_CLIENT_ID = extra.googleWebClientId ?? '';
/**
 * Switched off for now (January 2027): the app opens without asking for location or notifications.
 * To ask for location again, set ASK_LOCATION to true AND in app.json move ACCESS_COARSE_LOCATION
 * from android.blockedPermissions back to android.permissions.
 */
export const ASK_LOCATION: boolean = false;
/** false = notifications are asked for only when the reader turns them on in Profile. */
export const ASK_NOTIFICATIONS_ON_START: boolean = false;
export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
