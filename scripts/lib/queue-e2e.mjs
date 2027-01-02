/**
 * W26 P4/W27 P3: Optionen fuer den Queue-E2E-Lauf. Standard: 30 s Lease,
 * 45 s maxHalteMs (~70 s Wartezeit). Kurz: 800 ms Lease, 1,6 s maxHalteMs,
 * Ziel unter 5 s E2E (Halter drin bis Seite geladen).
 */
export function queueE2eOptionen(kurz = false) {
  if (kurz) {
    return {
      kurz: true,
      leaseMs: 800,
      maxHalteMs: 1600,
      minWarteMs: 1400,
      maxWarteMs: 4500,
      zielMs: 5000,
    };
  }
  return {
    kurz: false,
    leaseMs: 30000,
    maxHalteMs: 45000,
    minWarteMs: 55000,
    maxWarteMs: 90000,
    zielMs: null,
  };
}
