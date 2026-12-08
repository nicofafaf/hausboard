import { redirect } from "next/navigation";

/**
 * Der getrennte Übungsraum ist abgelöst. Geübt wird im normalen Raum auf der
 * gemeinsamen Bühne; dieser alte Einstieg führt dorthin zurück.
 */
export default function LegacyPracticePage() {
  redirect("/familieparty");
}
