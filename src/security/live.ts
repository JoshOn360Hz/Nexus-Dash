// Feed fragmented MP4 into MediaSource directly so the browser does not wait
// for a file-sized preload on low bitrate, always-open video responses.
function codec(bytes: Uint8Array) {
  const s = new TextDecoder("latin1").decode(bytes);
  const at = s.indexOf("avcC");
  const video =
    at >= 0
      ? "avc1." +
        Array.from(bytes.slice(at + 5, at + 8), (v) =>
          v.toString(16).padStart(2, "0"),
        ).join("")
      : s.includes("hvcC")
        ? "hvc1.1.6.L120.B0"
        : "";
  const audio = s.includes("mp4a")
    ? "mp4a.40.2"
    : s.includes("Opus")
      ? "opus"
      : "";
  if (!video) throw Error("Unsupported camera codec");
  return 'video/mp4; codecs="' + [video, audio].filter(Boolean).join(",") + '"';
}
function event(target: EventTarget, type: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function clean() {
      target.removeEventListener(type, ok);
      target.removeEventListener("error", fail);
      signal.removeEventListener("abort", fail);
    }
    function ok() {
      clean();
      resolve();
    }
    function fail() {
      clean();
      reject(Error("Playback ended"));
    }
    if (signal.aborted) return fail();
    target.addEventListener(type, ok);
    target.addEventListener("error", fail);
    signal.addEventListener("abort", fail);
  });
}
export async function playLive(
  video: HTMLVideoElement,
  url: string,
  signal: AbortSignal,
) {
  const media = new MediaSource();
  const objectURL = URL.createObjectURL(media);
  try {
    const opened = event(media, "sourceopen", signal);
    video.src = objectURL;
    await opened;
    const res = await fetch(url, { signal });
    if (!res.ok || !res.body) throw Error("No video");
    const reader = res.body.getReader();
    let buffer: SourceBuffer | undefined,
      init = new Uint8Array(0);
    while (!signal.aborted) {
      const { value, done } = await reader.read();
      if (done) throw Error("Stream ended");
      let block: Uint8Array<ArrayBuffer> = new Uint8Array(value);
      if (!buffer) {
        init = new Uint8Array([...init, ...block]);
        if (init.length > 2_000_000) throw Error("Missing stream headers");
        const view = new DataView(init.buffer);
        if (init.length < 8) continue;
        const first = view.getUint32(0);
        if (
          init.length < first + 8 ||
          init.length < first + view.getUint32(first)
        )
          continue;
        buffer = media.addSourceBuffer(codec(init));
        block = init;
      }
      buffer.appendBuffer(block);
      await event(buffer, "updateend", signal);
      const ranges = buffer.buffered;
      if (!ranges.length) continue;
      const end = ranges.end(ranges.length - 1);
      if (end - video.currentTime > 2.5 || video.currentTime < ranges.start(0))
        video.currentTime = Math.max(ranges.start(0), end - 0.45);
      if (video.paused) void video.play().catch(() => {});
      if (video.currentTime - ranges.start(0) > 18) {
        buffer.remove(0, video.currentTime - 8);
        await event(buffer, "updateend", signal);
      }
    }
  } finally {
    URL.revokeObjectURL(objectURL);
  }
}
