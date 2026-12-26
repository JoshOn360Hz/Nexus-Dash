import { VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cameras } from "../../shared/contracts";

export function GatewayVideo({
  i,
  focus = false,
  muted = true,
}: {
  i: number;
  focus?: boolean;
  muted?: boolean;
}) {
  let ref = useRef<HTMLVideoElement>(null),
    [status, set] = useState("Connecting");
  useEffect(() => {
    let disposed = false,
      attempt = 0,
      timer = 0,
      release = () => {};
    async function start() {
      if (disposed || document.hidden) return;
      let video = ref.current!,
        pc = new RTCPeerConnection(),
        abort = new AbortController(),
        last = 0,
        ended = false,
        watch = window.setInterval(() => {
          if (video.currentTime > last) {
            last = video.currentTime;
            attempt = 0;
            set("Live");
          } else fail();
        }, 10000);
      release = () => {
        ended = true;
        clearInterval(watch);
        abort.abort();
        pc.close();
        video.srcObject = null;
      };
      function fail() {
        if (ended) return;
        release();
        set("Offline · retrying");
        timer = window.setTimeout(
          start,
          Math.min(30000, 1000 * 2 ** attempt++),
        );
      }
      set("Connecting");
      pc.onconnectionstatechange = () => {
        if (["failed", "disconnected"].includes(pc.connectionState)) fail();
      };
      let stream = new MediaStream();
      pc.ontrack = (e) => {
        if (ended) return;
        stream.addTrack(e.track);
        video.srcObject = stream;
        e.track.onended = fail;
      };
      pc.addTransceiver("video", { direction: "recvonly" });
      if (focus) pc.addTransceiver("audio", { direction: "recvonly" });
      try {
        await pc.setLocalDescription(await pc.createOffer());
        if (pc.iceGatheringState !== "complete")
          await new Promise((r) => {
            pc.onicegatheringstatechange = () => {
              if (pc.iceGatheringState === "complete") r(null);
            };
            setTimeout(r, 1500);
          });
        let response = await fetch(
          "/api/feed/" + i + "?focus=" + Number(focus),
          {
            method: "POST",
            headers: { "Content-Type": "application/sdp" },
            body: pc.localDescription!.sdp,
            signal: abort.signal,
          },
        );
        if (!response.ok) throw Error();
        await pc.setRemoteDescription({
          type: "answer",
          sdp: await response.text(),
        });
      } catch {
        fail();
      }
    }
    function change() {
      clearTimeout(timer);
      release();
      void start();
    }
    document.addEventListener("visibilitychange", change);
    void start();
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", change);
      clearTimeout(timer);
      release();
    };
  }, [i, focus]);
  return (
    <div className="feed">
      <video
        ref={ref}
        muted={muted}
        autoPlay
        playsInline
        onPlaying={() => set("Live")}
        onWaiting={() => set("Buffering")}
      />
      {status !== "Live" && <VideoOff />}
      <small>
        {cameras[i]} · {status}
      </small>
    </div>
  );
}
