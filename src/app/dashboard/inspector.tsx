"use client";

import { EventLog } from "./event-log";
import { TokenCountdown } from "./token-countdown";
import { useTokenFeed } from "./use-token-feed";

/**
 * Owns the polling loop so the countdown and the event log read from one
 * source of truth — the same response that re-arms the clock is the one that
 * tells the log a refresh happened.
 */
export function Inspector() {
  const { snapshot, events, error, refetch } = useTokenFeed();

  return (
    <>
      <TokenCountdown snapshot={snapshot} error={error} onRefetch={() => void refetch()} />
      <EventLog events={events} />
    </>
  );
}
