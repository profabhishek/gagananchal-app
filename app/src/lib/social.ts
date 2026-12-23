import { API_URL } from './config';
import { request } from './http';

/** Likes, comments, reporting and blocking. Reading needs no login; the rest does. */

export type Social = { likes: number; liked: boolean; comments: number };
export type Comment = { id: number; body: string; user_id: number; name: string | null; mine: boolean; created_at: string };
export const REPORT_REASONS = ['abuse', 'hate', 'sexual', 'spam', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const social = {
  get: (id: number, token: string | null) => request<Social>(`${API_URL}/issues/${id}/social`, { token }),
  like: (id: number, on: boolean, token: string) => request<Social>(`${API_URL}/issues/${id}/like`, { method: on ? 'POST' : 'DELETE', token }),
  comments: (id: number, token: string | null, before?: number) =>
    request<{ data: Comment[]; more: boolean }>(`${API_URL}/issues/${id}/comments${before ? `?before=${before}` : ''}`, { token }),
  add: (id: number, body: string, token: string) => request<{ comment: Comment }>(`${API_URL}/issues/${id}/comments`, { body: { body }, token }),
  remove: (commentId: number, token: string) => request(`${API_URL}/comments/${commentId}`, { method: 'DELETE', token }),
  report: (commentId: number, reason: ReportReason, token: string) => request(`${API_URL}/comments/${commentId}/report`, { body: { reason }, token }),
  block: (userId: number, token: string) => request(`${API_URL}/users/${userId}/block`, { method: 'POST', token }),
  unblock: (userId: number, token: string) => request(`${API_URL}/users/${userId}/block`, { method: 'DELETE', token }),
  blocks: (token: string) => request<{ data: { id: number; name: string | null }[] }>(`${API_URL}/me/blocks`, { token }),
};
