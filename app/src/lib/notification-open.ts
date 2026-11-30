import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { issueIdFrom } from './notifications';

/** Opens the issue named in a tapped "new issue" notification (also when it launched the app). */
export function useOpenIssueFromNotification(enabled: boolean): void {
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !lastResponse) return;
    const key = lastResponse.notification.request.identifier;
    const id = issueIdFrom(lastResponse);
    if (id && handled.current !== key) {
      handled.current = key;
      router.push({ pathname: '/issue/[id]', params: { id: String(id) } });
    }
  }, [enabled, lastResponse]);
}
