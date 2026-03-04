import { useEffect, useRef } from 'react';
import { GenAILiveClient } from '../lib/gemini-live-client';

const FRAME_INTERVAL_MS = 5000;
const STARTUP_DELAY_MS = 2000; // Wait before sending first frame to let session stabilize
const MAX_FRAME_KB = 250; // Skip frames larger than this (base64 KB)

export function useCameraFrames(
  cameraRef: React.RefObject<any>,
  client: GenAILiveClient | null,
  connected: boolean,
  onNewFrame?: () => void,
) {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const capturingRef = useRef(false);
  const frameCount = useRef(0);

  useEffect(() => {
    if (!connected) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Delay first frame to let the Gemini session stabilize after setup
    const startCapturing = () => {
      intervalRef.current = setInterval(captureFrame, FRAME_INTERVAL_MS);
    };
    const startupTimer = setTimeout(startCapturing, STARTUP_DELAY_MS);

    async function captureFrame() {
      if (capturingRef.current) return;
      capturingRef.current = true;

      try {
        if (!cameraRef.current) return;

        // expo-camera CameraView: supports quality (0-1) and base64 directly
        const photo = await cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.08,
          shutterSound: false,
        });
        const base64: string | undefined = photo?.base64;

        if (!base64) return;

        const sizeKB = Math.round(base64.length / 1024);

        // Skip frames that are too large
        if (sizeKB > MAX_FRAME_KB) {
          console.warn(`[Camera] Frame skipped — ${sizeKB}KB exceeds ${MAX_FRAME_KB}KB limit`);
          return;
        }

        // Clear stale highlights — the camera view has changed
        onNewFrame?.();

        frameCount.current += 1;
        if (frameCount.current <= 3 || frameCount.current % 10 === 0) {
          console.log(
            `[Camera] Frame #${frameCount.current} sent (${sizeKB}KB)`,
          );
        }

        client?.sendRealtimeInput([
          { mimeType: 'image/jpeg', data: base64 },
        ]);
      } catch (e: any) {
        console.error('[Camera] Frame capture error:', e?.message || e);
      } finally {
        capturingRef.current = false;
      }
    }

    return () => {
      clearTimeout(startupTimer);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [connected, client, cameraRef, onNewFrame]);
}
