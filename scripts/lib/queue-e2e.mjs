/**
 * W26 P4: Optionen fuer den Queue-E2E-Lauf. Standard: 30 s Lease, 45 s
 * maxHalteMs (~70 s Wartezeit). Kurz: 1,2 s Lease, 2,4 s maxHalteMs (~3-4 s).
 */
export function queueE2eOptionen(kurz = false) {
  if (kurz) {
    return { kurz: true, leaseMs: 1200, maxHalteMs: 2400, minWarteMs: 2000, maxWarteMs: 6000 };
  }
  return { kurz: false, leaseMs: 30000, maxHalteMs: 45000, minWarteMs: 55000, maxWarteMs: 90000 };
}
