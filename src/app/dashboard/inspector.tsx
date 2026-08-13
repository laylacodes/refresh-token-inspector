"use client";

import { EventLog } from "./event-log";
import { LoopLab } from "./loop-lab";
import { TheftPanel } from "./theft-panel";
import { TokenCountdown } from "./token-countdown";
import { useTokenFeed } from "./use-token-feed";

/**
 * Owns the polling loop so the countdown, the log and the attack simulation
 * read from and write to one source of truth — the same response that re-arms
 * the clock is the one that tells the log a refresh happened.
 */
export function Inspector() {
  const { snapshot, events, error, refetch, log } = useTokenFeed();

  return (
    <>
      <TokenCountdown snapshot={snapshot} error={error} onRefetch={() => void refetch()} />
      <TheftPanel onEvent={log} />
      <LoopLab onEvent={log} />
      <EventLog events={events} />
    </>
  );
}
