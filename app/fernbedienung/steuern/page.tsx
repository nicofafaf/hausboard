import type { Metadata } from "next";
import { redirect } from "next/navigation";
import TvRemote from "@/components/tv/TvRemote";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import {
  remoteAccess,
  type RemoteIdentity,
  type RemotePoll,
} from "@/lib/tv/remote";
import { readGuestControl, readRemotePoll } from "@/lib/tv/remoteServer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "TV · HausBoard" };

/**
 * Runde 62: Die Fernbedienung zog von /fernbedienung hierher, weil
 * /fernbedienung jetzt die Big-Picture-Bühne des Bereichs TV ist.
 */
export default async function SteuernPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "family" && viewer.role === "TV") redirect("/tv");

  const identity: RemoteIdentity =
    viewer.kind === "family"
      ? { personId: viewer.personId, name: viewer.name, role: viewer.role }
      : { personId: null, name: "Gast", role: "GUEST" };

  const guestControl = await readGuestControl();
  const access = remoteAccess(identity.role, guestControl);
  const allowed = access === "resident" || access === "guest-allowed";

  const poll: RemotePoll = allowed
    ? await readRemotePoll(identity, Date.now(), guestControl)
    : {
        allowed: false,
        access,
        guestControl,
        paired: false,
        state: null,
        preview: null,
        controllerName: null,
      };

  // Die „Verbunden“-Leiste gehört zu Spielrunden und Lobbys. Auf der
  // Fernbedienung würde sie die Knöpfe unten verdecken; die Kopplung selbst
  // liegt im Fernbedienungs-Cookie und im TV-Paar-Code.
  return (
    <TvRemote
      initial={{
        name: identity.name,
        isAdmin: identity.role === "ADMIN",
        poll,
      }}
    />
  );
}
