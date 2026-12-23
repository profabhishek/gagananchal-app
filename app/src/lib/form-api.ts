import AsyncStorage from '@react-native-async-storage/async-storage';

import { FORM_API_URL } from './config';
import { request } from './http';

/** Client for the Hindi scholars' form portal (gaganchal_form/api). Same rules as the web form. */

export type Country = { iso: string; name: string; code: number; min: number; max: number };

export type FormConfig = {
  open: boolean;
  closed_message: string;
  professions: string[];
  classifications: string[];
  countries: Country[];
  max_file_bytes: number;
  max_files: number;
  attachment_required: boolean;
  allowed_extensions: string[];
  captcha_length: number;
  otp_ttl_minutes: number;
  otp_resend_seconds: number;
  verified_minutes: number;
  remarks_max: number;
  ack_email: boolean;
};

export type Captcha = { format: 'png' | 'svg'; image: string; width: number; height: number; captcha_token: string };
export type Submitted = { reg_no: string; name: string; email: string; submitted_at: string; submitted_on: string; files: number; ack_email: boolean };
export type PickedFile = { uri: string; name: string; size: number; mimeType: string; webFile?: Blob };

const url = (action: string) => `${FORM_API_URL}?a=${action}`;

function form(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

export const formApi = {
  config: () => request<FormConfig & { ok: true }>(url('config')),
  captcha: () => request<Captcha & { ok: true }>(url('captcha')),
  sendOtp: (email: string, captcha: string, captchaToken: string) =>
    request<{ pending_token: string; resend_seconds: number; ttl_minutes: number; message: string }>(url('otp_send'), {
      body: form({ email, captcha, captcha_token: captchaToken }),
    }),
  resendOtp: (pendingToken: string) =>
    request<{ pending_token: string; resend_seconds: number; message: string }>(url('otp_resend'), { body: form({ pending_token: pendingToken }) }),
  verifyOtp: (pendingToken: string, otp: string) =>
    request<{ email: string; verified_token: string; valid_minutes: number }>(url('otp_verify'), {
      body: form({ pending_token: pendingToken, otp }),
    }),
  submit: (fields: Record<string, string>, files: PickedFile[]) => {
    const fd = form(fields);
    files.forEach((f, i) => {
      if (f.webFile) fd.append(`file_${i + 1}`, f.webFile, f.name);
      // on Android and iPhone, React Native's FormData sends a local file from its uri
      else fd.append(`file_${i + 1}`, { uri: f.uri, name: f.name, type: f.mimeType } as unknown as Blob);
    });
    return request<Submitted & { ok: true }>(url('submit'), { body: fd, timeoutMs: 180000 });
  },
};

const LAST_KEY = 'form:last:v1';

export async function saveLastSubmission(s: Submitted): Promise<void> {
  await AsyncStorage.setItem(LAST_KEY, JSON.stringify(s)).catch(() => {});
}

export async function readLastSubmission(): Promise<Submitted | null> {
  const raw = await AsyncStorage.getItem(LAST_KEY).catch(() => null);
  return raw ? (JSON.parse(raw) as Submitted) : null;
}

export function humanBytes(n: number): string {
  if (n >= 1048576) return `${(n / 1048576).toFixed(n % 1048576 === 0 ? 0 : 1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

export const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

/** Same mobile rules as the portal (validation.php check_mobile). Returns the national digits or null. */
export function checkMobile(country: Country | undefined, input: string, allowRepeated = false): string | null {
  if (!country) return null;
  let d = input.replace(/[\s\-().]/g, '');
  if (!/^\+?\d+$/.test(d)) return null;
  d = d.replace(/^\+/, '');
  if (d.length > country.max && d.startsWith(String(country.code))) d = d.slice(String(country.code).length);
  if (d.length > country.min && d[0] === '0') d = d.replace(/^0+/, '');
  if (country.iso === 'IN') return /^[6-9]\d{9}$/.test(d) && (allowRepeated || !/^(\d)\1{9}$/.test(d)) ? d : null;
  const lo = Math.max(4, country.min);
  const hi = Math.min(14, Math.max(country.max, lo));
  if (d.length < lo || d.length > hi || String(country.code).length + d.length > 15 || /^(\d)\1+$/.test(d)) return null;
  return d;
}
