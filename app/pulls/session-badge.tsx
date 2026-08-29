'use client';

import { useSyncExternalStore } from 'react';
import { getReviewerSessionName } from '@/lib/reviewer-session';

const subscribe = () => () => undefined;

export default function SessionBadge() {
  const name = useSyncExternalStore(subscribe, getReviewerSessionName, () => 'Assigning…');

  return (
    <div className="session-badge" aria-live="polite">
      <span>Reviewer session</span>
      <strong>{name}</strong>
      <small>Look for this name on published comments.</small>
    </div>
  );
}
