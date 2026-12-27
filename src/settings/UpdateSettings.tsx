import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  CircleCheck,
  History,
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
export function useUpdateAvailable(online: boolean) {
  const { data } = useQuery<Status>({
    queryKey: ["updates"],
    queryFn: () => api("updates"),
    enabled: online,
    refetchInterval: 60000,
    retry: false,
  });
  return !!(
    online &&
    data?.enabled &&
    data.latest &&
    data.latest !== data.current &&
    !data.busy
  );
}
export function UpdateBadge({ online }: { online: boolean }) {
  return useUpdateAvailable(online) ? (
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
      <div className="updateEmpty">
        <ArrowDownToLine />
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
    <section className="updatePanel">
      <div className="updateSummary">
        <div className="updateHeading" role="status">
          <span>
            <Icon className={busy ? "syncSpinner" : ""} />
          </span>
          <h2>{title}</h2>
        </div>
        <dl className="updateVersions">
          <dt>Installed</dt>
          <dd>
            <code>{info.current.slice(0, 8)}</code>
          </dd>
          {info.latest && (
            <>
              <dt>Latest</dt>
              <dd>
                <code>{info.latest.slice(0, 8)}</code>
              </dd>
            </>
          )}
        </dl>
      </div>
      <div className="updateNotes">
        <h3>
          <History />
          {available ? "Recent changes" : "Update status"}
        </h3>
        {available && info.notes?.trim() ? (
          <ul>
            {info.notes
              .trim()
              .split(/\r?\n/)
              .filter(Boolean)
              .map((line, i) => (
                <li key={i}>{line}</li>
              ))}
          </ul>
        ) : (
          <p>
            {busy
              ? info.phase
              : available
                ? "No release notes provided."
                : info.error
                  ? "Check the connection and try again."
                  : info.checked
                    ? "You’re running the latest version."
                    : "Check for updates to compare versions."}
          </p>
        )}
      </div>
      <div className="updateControls">
        {info.error && !busy && <p role="alert">{info.error}</p>}
        {(command.isError || query.isError) && (
          <p role="alert">
            {info.phase === "Restarting"
              ? "Reconnecting…"
              : "Could not contact the updater. Check the Pi service."}
          </p>
        )}
        {dirty && available && <p>Waiting for settings to be saved.</p>}
        {confirming && (
          <p>
            Keep the Pi powered on. The dashboard will restart automatically.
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
      </div>
    </section>
  );
}
