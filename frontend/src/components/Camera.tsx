"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { Mark } from "./Loader";

/** Takes a photo with the device's camera. There is deliberately no way to pick a saved picture. */
export function Camera({ front = true, title, onPhoto, onClose }: { front?: boolean; title: string; onPhoto: (jpeg: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState(front);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let closed = false;
    setReady(false);
    setError("");
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("insecure");
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing ? "user" : "environment", width: { ideal: 1280 } } });
        if (closed) return stream.getTracks().forEach((t) => t.stop());
        video.current!.srcObject = stream;
      } catch (e) {
        const name = e instanceof Error ? e.name : "";
        setError(
          name === "NotAllowedError" ? "The camera is blocked. Allow it for this site in your browser settings, then try again."
          : name === "NotFoundError" ? "No camera was found on this device. Use a phone or a laptop with a camera."
          : name === "NotReadableError" ? "Another app is using the camera. Close it and try again."
          : "The camera could not be opened."
        );
      }
    })();
    return () => {
      closed = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function take() {
    const v = video.current!;
    const scale = Math.min(1, 1000 / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
    onPhoto(canvas.toDataURL("image/jpeg", 0.8));
  }

  return (
    <div className="fixed inset-0 z-[70] grid grid-rows-[auto_minmax(0,1fr)_auto] fade-in" role="dialog" aria-modal aria-label={title} style={{ background: "#000", color: "#fff", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex items-center justify-between p-4">
        <p className="font-semibold">{title}</p>
        <button className="w-11 h-11 grid place-items-center" onClick={onClose} aria-label="Close camera"><X size={24} /></button>
      </div>
      <div className="relative grid place-items-center overflow-hidden">
        {error ? (
          <p role="alert" className="max-w-xs text-center p-4">{error}</p>
        ) : (
          <>
            {!ready && <Mark />}
            <video ref={video} autoPlay playsInline muted onPlaying={() => setReady(true)} className="absolute inset-0 w-full h-full object-contain" style={{ opacity: ready ? 1 : 0, transform: facing ? "scaleX(-1)" : undefined }} />
          </>
        )}
      </div>
      <div className="grid grid-cols-3 items-center justify-items-center p-5">
        <span />
        <button className="w-[74px] h-[74px] rounded-full disabled:opacity-30" style={{ background: "#fff", boxShadow: "0 0 0 4px #000, 0 0 0 7px #fff" }} disabled={!ready} onClick={take} aria-label="Take photo" />
        <button className="w-12 h-12 grid place-items-center" onClick={() => setFacing(!facing)} aria-label="Switch camera"><RefreshCw size={24} /></button>
      </div>
    </div>
  );
}
