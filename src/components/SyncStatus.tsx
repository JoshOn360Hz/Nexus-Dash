import { LoaderCircle } from "lucide-react";
import type { Device } from "../../shared/contracts";

export function SyncStatus({
  device,
}: {
  device: Pick<Device, "syncing" | "missed">;
}) {
  if (!device.syncing && !device.missed) return null;
  return (
    <small className="syncHint" role="status">
      {device.syncing ? (
        <>
          <LoaderCircle aria-hidden="true" className="syncSpinner" />
          <span className="sr-only">Syncing</span>
        </>
      ) : (
        "Check device"
      )}
    </small>
  );
}
