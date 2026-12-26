import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  CircleCheck,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";
import { api } from "../lib/api";
import "./updates.css";
type Status = {
  enabled: boolean;
  current: string;
  latest?: string;
  notes?: string;
  checked?: number;
  phase: string;
  busy: boolean;
  error?: string;
};
export function UpdateBadge({ online }: { online: boolean }) {
  const { data } = useQuery<Status>({
    queryKey: ["updates"],
    queryFn: () => api("updates"),
    enabled: online,
    refetchInterval: 60000,
    retry: false,
  });
  return data?.latest && data.latest !== data.current && !data.busy ? (
    <span
      className="updateBadge"
      title="Update available"
      role="img"
      aria-label="Update available"
    />
  ) : null;
}
export function UpdateSettings({ dirty }: { dirty: boolean }) {
  const [review, setReview] = useState("");
  const query = useQuery<Status>({
    queryKey: ["updates"],
    queryFn: () => api("updates"),
    refetchInterval: (q) => (q.state.data?.busy ? 1200 : 5000),
    retry: false,
  });
  const command = useMutation({
    mutationFn: async (action: string) => {
      await api("updates", { action });
      await new Promise((resolve) => setTimeout(resolve, 800));
      await query.refetch();
    },
  });
  const info = query.data;
  if (!info)
    return (
      <p role="status">
        {query.isError
          ? "Unable to reach the updater. Retrying…"
          : "Reading update status…"}
      </p>
    );
  if (!info.enabled)
    return (
      <div className="stack">
        <h2>Updates</h2>
        <p>Available on the Pi after running the latest Nexus installer.</p>
      </div>
    );
  const available = info.latest && info.latest !== info.current;
  const busy = command.isPending || info.busy;
  const confirming = available && review === info.latest;
  const Icon = busy
    ? LoaderCircle
    : info.error
      ? AlertCircle
      : available
        ? ArrowDownToLine
        : CircleCheck;
  const title = busy
    ? info.busy
      ? info.phase
      : "Starting…"
    : info.error
      ? "Update needs attention"
      : available
        ? "Update available"
        : info.checked
          ? "Up to date"
          : "Waiting for the first check";
  function start(action: string) {
    setReview("");
    command.mutate(action);
  }
  return (
    <section className="stack updatePanel">
      <div className="updateHeading" role="status">
        <Icon className={busy ? "syncSpinner" : ""} />
        <h2>{title}</h2>
      </div>
      <div className="updateVersions">
        <span>
          Installed <code>{info.current.slice(0, 8)}</code>
        </span>
        {info.latest && (
          <span>
            Latest <code>{info.latest.slice(0, 8)}</code>
          </span>
        )}
      </div>
      <small>
        Checks main every six hours · Manual installation
        {info.checked
          ? " · Last checked " + new Date(info.checked).toLocaleString()
          : ""}
      </small>
      {available && info.notes && (
        <div className="updateNotes">
          <strong>Recent changes</strong>
          <p>{info.notes}</p>
        </div>
      )}
      {info.error && !busy && <p role="alert">{info.error}</p>}
      {(command.isError || query.isError) && (
        <p role="alert">
          {info.phase === "Restarting"
            ? "Reconnecting…"
            : "Could not contact the updater. Check the Pi service."}
        </p>
      )}
      {dirty && available && <p>Save your settings before installing.</p>}
      {confirming && (
        <p>
          The dashboard will restart and reload when ready. Keep the Pi powered
          on.
        </p>
      )}
      <div className="updateActions">
        {confirming ? (
          <button onClick={() => setReview("")}>Cancel</button>
        ) : (
          <button disabled={busy} onClick={() => start("check")}>
            <RefreshCw />
            Check now
          </button>
        )}
        {info.latest && available && (
          <button
            className="primary"
            disabled={busy || dirty}
            onClick={() =>
              confirming ? start(info.latest!) : setReview(info.latest!)
            }
          >
            <ArrowDownToLine />
            {confirming ? "Confirm install" : "Install update"}
          </button>
        )}
      </div>
    </section>
  );
}
