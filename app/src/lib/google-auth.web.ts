export function googleAvailable(): boolean {
  return false;
}
export type GoogleResult = { status: 'ok'; idToken: string } | { status: 'cancelled' } | { status: 'error'; message: string };
export async function googleSignIn(): Promise<GoogleResult> {
  return { status: 'error', message: 'Not available on the web.' };
}
export async function googleSignOut(): Promise<void> {}
