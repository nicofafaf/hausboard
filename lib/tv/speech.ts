/**
 * Ruhige Stimme am TV. Deutsch, Lautstärke 0,6 (einstellbar).
 * Fehlt eine deutsche Stimme, bleibt es beim Text – lieber leise als falsch.
 */
export function speak(text: string, volume: number): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  const german = synth
    .getVoices()
    .find((voice) => voice.lang.toLowerCase().startsWith("de"));
  if (!german) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "de-DE";
  utterance.voice = german;
  utterance.volume = Math.min(1, Math.max(0, volume));
  utterance.rate = 0.94;
  utterance.pitch = 1;
  synth.cancel();
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}
