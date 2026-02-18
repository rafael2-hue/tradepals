import { requireNativeModule } from 'expo-modules-core';

interface PCMPlayerType {
  startPlayer(sampleRate: number): void;
  addPCMData(base64: string): void;
  getQueuedSampleCount(): number;
  stopPlayer(): void;
}

let PCMPlayer: PCMPlayerType | null = null;
try {
  PCMPlayer = requireNativeModule('PCMPlayer');
  console.log('[PCMPlayer] Native module loaded successfully');
} catch (e: any) {
  console.log('[PCMPlayer] Native module not available:', e?.message || 'Expo Go mode');
}

export default PCMPlayer;
