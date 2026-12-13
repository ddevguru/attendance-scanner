"use client";

import { ChangeEvent, useRef, useState } from "react";

interface PhotoPickerProps {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
}

function resizeImageToDataUrl(img: HTMLImageElement | HTMLVideoElement, w: number, h: number): string {
  const maxDim = 400;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }
  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function PhotoPicker({ value, onChange }: PhotoPickerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [camError, setCamError] = useState("");

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  async function openCamera() {
    setCamError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError("Camera requires HTTPS or localhost.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch (e) {
      setCamError(e instanceof Error ? e.message : "Camera permission denied.");
    }
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const dataUrl = resizeImageToDataUrl(video, video.videoWidth, video.videoHeight);
    onChange(dataUrl);
    stopCamera();
  }

  function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        onChange(resizeImageToDataUrl(img, img.width, img.height));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  return (
    <div style={{ marginBottom: "1rem" }}>
      <label className="label" style={{ display: "block", marginBottom: "0.5rem" }}>
        Profile Photo (Camera Click or Upload)
      </label>

      <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
        {value ? (
          <img src={value} alt="Profile Preview" className="avatarRing" />
        ) : (
          <div className="avatarInitials" style={{ fontSize: "1.1rem" }}>
            📷
          </div>
        )}

        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <button type="button" className="btn btnPrimary" onClick={openCamera}>
            Click Photo (Camera)
          </button>
          <button
            type="button"
            className="btn btnOutline"
            onClick={() => fileInputRef.current?.click()}
          >
            Upload Photo
          </button>
          {value && (
            <button
              type="button"
              className="btn btnDanger"
              onClick={() => onChange(null)}
            >
              Remove
            </button>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={handleFileUpload}
        />
      </div>

      {camError && (
        <p style={{ color: "var(--danger)", fontSize: "0.84rem", marginTop: "0.4rem" }}>
          {camError}
        </p>
      )}

      {cameraOpen && (
        <div
          style={{
            marginTop: "0.75rem",
            padding: "0.75rem",
            borderRadius: 12,
            background: "#0b1526",
            textAlign: "center",
          }}
        >
          <video
            ref={videoRef}
            playsInline
            muted
            style={{ width: "100%", maxWidth: 320, borderRadius: 10 }}
          />
          <div style={{ display: "flex", justifyContent: "center", gap: "0.6rem", marginTop: "0.65rem" }}>
            <button type="button" className="btn btnGold" onClick={capturePhoto}>
              Capture Photo
            </button>
            <button type="button" className="btn btnDanger" onClick={stopCamera}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

