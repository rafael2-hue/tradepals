import { useEffect, useRef } from 'react';
import { Camera } from 'react-native-vision-camera';
import { GenAILiveClient } from '../lib/gemini-live-client';

const FRAME_INTERVAL_MS = 2500;

async function readFileAsBase64(uri: string): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const base64 = result.split(',')[1] || result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function useCameraFrames(
  cameraRef: React.RefObject<Camera | null>,
  client: GenAILiveClient,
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

    intervalRef.current = setInterval(async () => {
      if (capturingRef.current) return;
      capturingRef.current = true;

      try {
        if (!cameraRef.current) return;

        const photo = await cameraRef.current.takePhoto({
          flash: 'off',
          enableShutterSound: false,
        });

        if (!photo?.path) return;

        const uri = photo.path.startsWith('file://')
          ? photo.path
          : `file://${photo.path}`;

        const base64 = await readFileAsBase64(uri);

        // Clear stale highlights — the camera view has changed
        onNewFrame?.();

        frameCount.current += 1;
        if (frameCount.current <= 3 || frameCount.current % 10 === 0) {
          console.log(
            `[Camera] Frame #${frameCount.current} sent (${Math.round(base64.length / 1024)}KB)`,
          );
        }

        client.sendRealtimeInput([
          { mimeType: 'image/jpeg', data: base64 },
        ]);
      } catch (e: any) {
        console.error('[Camera] Frame capture error:', e?.message || e);
      } finally {
        capturingRef.current = false;
      }
    }, FRAME_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [connected, client, cameraRef, onNewFrame]);
}
