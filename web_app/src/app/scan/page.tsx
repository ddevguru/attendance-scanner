"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import Navbar from "@/components/Navbar";
import { apiFetch } from "@/lib/api";

interface ScanResult {
  success: boolean;
  status: string;
  message: string;
  error_code?: string;
  scan?: {
    scan_id: string;
    scanned_at: string;
    location_name: string;
    distance_meters: number;
  };
}

export default function ScanPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [manualPayload, setManualPayload] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lon: number; acc: number } | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const getPosition = (): Promise<{ lat: number; lon: number; acc: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Browser geolocation is not supported on this device."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const c = {
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            acc: pos.coords.accuracy,
          };
          setCoords(c);
          resolve(c);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(new Error("Location permission is required. Please enable GPS access."));
          } else {
            reject(new Error(err.message || "Unable to obtain GPS coordinates."));
          }
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  };

  const submitQrPayload = useCallback(
    async (qrPayload: string) => {
      if (submitting || !qrPayload.trim()) return;
      setSubmitting(true);
      setResult(null);
      try {
        const gps = await getPosition();
        const res = await apiFetch<ScanResult>("/scans/submit", {
          method: "POST",
          body: JSON.stringify({
            qr_payload: qrPayload.trim(),
            latitude: gps.lat,
            longitude: gps.lon,
            gps_accuracy: gps.acc,
            location_permission_granted: true,
            platform: "WEB",
          }),
        });
        setResult(res);
        stopCamera();
      } catch (err) {
        const e = err as Error & { error_code?: string };
        setResult({
          success: false,
          status: "REJECTED",
          error_code: e.error_code || "SCAN_FAILED",
          message: e.message || "Scan failed.",
        });
      } finally {
        setSubmitting(false);
      }
    },
    [submitting, stopCamera]
  );

  async function startCamera() {
    setCameraError("");
    setResult(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera API requires HTTPS (or localhost) and a supported browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera access denied or unavailable: ${err.message}`
          : "Camera access denied."
      );
    }
  }

  useEffect(() => {
    if (!cameraActive) return;
    let rafId = 0;

    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height);
          if (code && code.data) {
            submitQrPayload(code.data);
            return;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cameraActive, submitQrPayload]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  return (
    <>
      <Navbar />
      <main className="container" style={{ maxWidth: 680 }}>
        <div className="card" style={{ marginBottom: "1rem" }}>
          <h1 style={{ color: "var(--navy)", marginBottom: "0.35rem" }}>QR Attendance Scanner</h1>
          <p style={{ color: "var(--text-muted)", fontSize: "0.9rem", marginBottom: "1rem" }}>
            Camera and GPS location permissions are required. In production, browser camera and geolocation require a secure HTTPS connection.
          </p>

          {cameraError && <div className="alert alertError">{cameraError}</div>}

          <div style={{ display: "flex", gap: "0.75rem", marginBottom: "1rem", flexWrap: "wrap" }}>
            {!cameraActive ? (
              <button type="button" className="btn btnPrimary" onClick={startCamera}>
                Start Camera Scanner
              </button>
            ) : (
              <button type="button" className="btn btnDanger" onClick={stopCamera}>
                Stop Camera
              </button>
            )}
          </div>

          <div style={{ position: "relative", background: "#0b1526", borderRadius: 8, overflow: "hidden", minHeight: cameraActive ? 280 : 0 }}>
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ width: "100%", display: cameraActive ? "block" : "none" }}
            />
            <canvas ref={canvasRef} style={{ display: "none" }} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitQrPayload(manualPayload);
            }}
            style={{ marginTop: "1.25rem", borderTop: "1px solid var(--border)", paddingTop: "1rem" }}
          >
            <div className="formGroup">
              <label className="label">Or Enter / Paste QR Payload</label>
              <input
                type="text"
                className="input"
                placeholder="STATIC:... or DYN:..."
                value={manualPayload}
                onChange={(e) => setManualPayload(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btnGold" disabled={submitting || !manualPayload.trim()}>
              {submitting ? "Verifying GPS & QR..." : "Submit Attendance Scan"}
            </button>
          </form>

          {coords && (
            <p style={{ marginTop: "0.75rem", fontSize: "0.84rem", color: "var(--text-muted)" }}>
              Last GPS fix: {coords.lat.toFixed(6)}, {coords.lon.toFixed(6)} (&plusmn;{coords.acc.toFixed(1)}m)
            </p>
          )}
        </div>

        {result && (
          <div className={`alert ${result.success ? "alertSuccess" : "alertError"}`}>
            <h3 style={{ marginBottom: "0.25rem" }}>
              {result.success ? "Scan Verified & Recorded" : `Scan Rejected (${result.error_code})`}
            </h3>
            <p>{result.message}</p>
            {result.scan && (
              <p style={{ marginTop: "0.4rem", fontSize: "0.88rem" }}>
                Location: <strong>{result.scan.location_name}</strong> &bull; Distance:{" "}
                <strong>{result.scan.distance_meters}m</strong>
              </p>
            )}
          </div>
        )}
      </main>
    </>
  );
}

