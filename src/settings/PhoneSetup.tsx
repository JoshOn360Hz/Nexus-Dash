import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { LoaderCircle, X } from "lucide-react";
import { plugins, type Plugin } from "../../shared/plugins";
import { api } from "../lib/api";
export function PhoneSetup({
  id,
  close,
  receive,
}: {
  id: Plugin;
  close: () => void;
  receive: (fields: Record<string, string>) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pair, set] = useState<{ url: string; fingerprint: string }>();
  const [error, fail] = useState("");
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    let key = "",
      timer = 0,
      disposed = false;
    function cancel() {
      if (key) void api("phone", { op: "cancel", key }).catch(() => {});
    }
    async function poll() {
      try {
        const data = await api("phone", { op: "poll", key });
        if (disposed) return;
        if (data.expired)
          return fail("Code expired. Close and reopen to try again.");
        if (data.fields) return receive(data.fields);
        timer = window.setTimeout(poll, 1200);
      } catch {
        fail("Connection lost. Close and retry.");
      }
    }
    timer = window.setTimeout(async () => {
      try {
        const data = await api("phone", { op: "start", id });
        key = data.key;
        if (disposed) return cancel();
        set(data);
        void poll();
      } catch {
        fail(
          "Connect the display to your home network and try again from the Pi.",
        );
      }
    }, 0);
    return () => {
      disposed = true;
      clearTimeout(timer);
      cancel();
      el.close();
    };
  }, [id]);
  return (
    <dialog
      aria-label="Phone setup"
      ref={ref}
      className="phoneSetup"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
    >
      {pair && !error && (
        <QRCodeSVG value={pair.url} marginSize={4} size={240} />
      )}
      <div>
        <div className="row">
          <h2>{plugins[id].name}</h2>
          <button
            className="ml-auto"
            aria-label="Close phone setup"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {error ? (
          <p>{error}</p>
        ) : pair ? (
          <>
            <p>Scan on the same Wi-Fi. One use, valid for 3 minutes.</p>
            <small>
              If your phone warns about the certificate, verify this SHA-256
              fingerprint first. If you can’t verify it, enter details on the
              display.
            </small>
            <code>{pair.fingerprint}</code>
          </>
        ) : (
          <LoaderCircle aria-label="Preparing code" />
        )}
      </div>
    </dialog>
  );
}
