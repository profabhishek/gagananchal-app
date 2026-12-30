import { API_URL } from './config';
import { request } from './http';

/** Feedback and suggestions on the last few issues. The server decides which issues are open for it. */

export type FeedbackIssue = { id: number; title_hi: string; title_en: string; cover: string | null };
export type SentFeedback = {
  ref_no: string;
  issue_hi: string;
  issue_en: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  submitted_at: string;
};

export const FEEDBACK_MAX = 5000;

export const feedbackApi = {
  issues: () => request<{ data: FeedbackIssue[] }>(`${API_URL}/feedback/issues`),
  mine: (token: string) => request<{ data: SentFeedback[] }>(`${API_URL}/me/feedback`, { token }),
  send: (body: { issue_id: number; message: string; name: string; country: string; phone: string; email: string }, token: string) =>
    request<{ feedback: SentFeedback }>(`${API_URL}/feedback`, { body, token, timeoutMs: 40000 }),
};
