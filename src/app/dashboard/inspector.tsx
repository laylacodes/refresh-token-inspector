"use client";

import { EventLog } from "./event-log";
import { LoopLab } from "./loop-lab";
import { TheftPanel } from "./theft-panel";
import { TokenCountdown } from "./token-countdown";
import { TokenLineage } from "./token-lineage";
import { useTokenFeed } from "./use-token-feed";

/**
 * Owns the polling loop so the countdown, the lineage, the log and the attack
 * simulation read from and write to one source of truth — the same response
 * that re-arms the clock is the one that tells the log a refresh happened.
 */
export function Inspector() {
  const { snapshot, events, error, generations, revoked, revokeFamily, refetch, log } =
    useTokenFeed();

  return (
    <>
      <TokenCountdown snapshot={snapshot} error={error} onRefetch={() => void refetch()} />
      <TokenLineage generations={generations} revoked={revoked} />
      <TheftPanel onEvent={log} onFamilyRevoked={revokeFamily} />
      <LoopLab onEvent={log} />
      <EventLog events={events} />
    </>
  );
}
