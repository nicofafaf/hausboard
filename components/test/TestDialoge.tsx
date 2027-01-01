"use client";

import { useState } from "react";
import TaskSheet, { type SheetPerson, type SheetTask } from "@/components/haushalt/TaskSheet";
import MomentOverlay from "@/components/moments/MomentOverlay";
import EveningReminderStrip from "@/components/abend/EveningReminderStrip";
import type { MomentData } from "@/lib/moments/moments";

/**
 * W9 P3: Testfläche für Dialoge, die in keiner Seite eingebunden sind
 * (TaskSheet, MomentOverlay, AbendBlatt). Rendert die echten Bauteile mit
 * echten Daten. Die Seite ist ohne `HAUSBOARD_TEST_DIALOGE=1` nicht erreichbar.
 */
export default function TestDialoge({
  dialog,
  task,
  people,
  moment,
  publicKey,
}: {
  dialog: "task" | "moment" | "moment-tv" | "abend" | undefined;
  task: SheetTask | null;
  people: SheetPerson[];
  moment: MomentData | null;
  publicKey: string;
}) {
  const [offen, setOffen] = useState(true);

  return (
    <main className="testdialoge" data-test-dialoge data-test-dialog={dialog ?? "keiner"}>
      {dialog === "task" && task && offen ? (
        <TaskSheet task={task} people={people} onClose={() => setOffen(false)} />
      ) : null}
      {dialog === "moment" && moment && offen ? (
        <MomentOverlay moment={moment} onClose={() => setOffen(false)} variant="auto" />
      ) : null}
      {dialog === "moment-tv" && moment && offen ? (
        <MomentOverlay moment={moment} onClose={() => setOffen(false)} variant="tv" />
      ) : null}
      {dialog === "abend" ? <EveningReminderStrip publicKey={publicKey} /> : null}
    </main>
  );
}
