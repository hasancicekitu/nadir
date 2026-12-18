// In-memory event log, kept only while the page is open. Events have the shape a
// future `POST /answers` endpoint would accept, so a backend is only a transport change.

export function createEventLog({ sink = null } = {}) {
  const events = [];
  return {
    log(event) {
      const e = { ts: Date.now(), ...event };
      events.push(e);
      if (sink) {
        try { sink(e); } catch { /* never let telemetry break the game */ }
      }
      return e;
    },
    all: () => events.slice(),
    /** Inputs the bank did not know: candidates for "report a missing answer". A name that is
     *  an answer elsewhere (known-elsewhere) may still be missing from a curated list. */
    misses: () => events.filter((e) => e.type === 'attempt' && (e.status === 'miss' || e.status === 'known-elsewhere')),
  };
}
