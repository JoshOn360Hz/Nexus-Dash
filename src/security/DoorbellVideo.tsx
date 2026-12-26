import { useEffect, useRef, useState } from "react";
import { VideoOff, RefreshCw } from "lucide-react";

export function DoorbellVideo({ id, muted }: { id: string; muted: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, set] = useState("Connecting");
  const [attempt, retry] = useState(0);
  const [stamp, refresh] = useState(Date.now);
  const [missing, failImage] = useState(false);
  useEffect(() => {
    const el = video.current!;
    let stopped = false;
    const pc = new RTCPeerConnection();
    const media = new MediaStream();
    const socket = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/api/doorbells/" +
        encodeURIComponent(id) +
        "/live",
    );
    let gather = 0;
    const deadline = window.setTimeout(fail, 24000);
    function stop() {
      stopped = true;
      clearTimeout(gather);
      clearTimeout(deadline);
      el.onplaying = el.onerror = null;
      socket.close();
      pc.close();
      el.srcObject = null;
    }
    function fail() {
      if (stopped) return;
      stop();
      set("Live unavailable");
    }
    set("Connecting");
    refresh(Date.now());
    el.onplaying = () => {
      if (el.videoWidth) {
        clearTimeout(deadline);
        set("Live");
      }
    };
    el.onerror = fail;
    pc.onconnectionstatechange = () => {
      if (["failed", "closed", "disconnected"].includes(pc.connectionState))
        fail();
    };
    pc.ontrack = ({ track }) => {
      if (stopped) return;
      media.addTrack(track);
      el.srcObject = media;
      if (track.kind === "video") track.onended = fail;
    };
    socket.onclose = socket.onerror = fail;
    socket.onmessage = async (event) => {
      try {
        const { answer } = JSON.parse(event.data);
        await pc.setRemoteDescription({ type: "answer", sdp: answer });
      } catch {
        fail();
      }
    };
    socket.onopen = async () => {
      try {
        pc.addTransceiver("video", { direction: "recvonly" });
        pc.addTransceiver("audio", { direction: "recvonly" });
        await pc.setLocalDescription(await pc.createOffer());
        if (pc.iceGatheringState !== "complete")
          await new Promise<void>((done) => {
            gather = window.setTimeout(done, 1500);
            pc.onicegatheringstatechange = () => {
              if (pc.iceGatheringState === "complete") done();
            };
          });
        if (!stopped) socket.send(pc.localDescription!.sdp);
      } catch {
        fail();
      }
    };
    return stop;
  }, [id, attempt]);
  useEffect(() => {
    if (status !== "Live unavailable") return;
    const timer = setInterval(() => {
      if (!document.hidden) refresh(Date.now());
    }, 15000);
    return () => clearInterval(timer);
  }, [status]);
  return (
    <div className="feed bellFeed">
      <video autoPlay muted={muted} playsInline ref={video} />
      {status !== "Live" && (
        <img
          alt=""
          hidden={missing}
          src={
            "/api/doorbells/" + encodeURIComponent(id) + "/snapshot?t=" + stamp
          }
          onLoad={() => failImage(false)}
          onError={() => failImage(true)}
        />
      )}
      {status === "Live unavailable" && (
        <button className="bellRetry" onClick={() => retry((n) => n + 1)}>
          <RefreshCw />
          Retry live
        </button>
      )}
      {missing && status === "Connecting" && <VideoOff />}
      <small role="status">{status}</small>
    </div>
  );
}
