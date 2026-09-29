// SPT-341 — page acquisition helper shared by ScanCertScreen (new
// template) and CertEditorScreen ("add pages" in an existing one).
//
// Three sources, all return the same shape:
//   { pageImageUris: string[]; originalPdfLocalUri: string | null }
//
// pageImageUris are local file:// JPGs ready to upload (rasterized
// from PDF source where applicable). originalPdfLocalUri is set only
// when the source was a single existing PDF — the caller can decide
// whether to store the PDF alongside the rasters (template-vector
// base path) or discard it.

import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

let DocumentPicker: any = null;
let DocumentScanner: any = null;
let PdfThumbnail: any = null;
try {
  DocumentPicker = require('expo-document-picker');
} catch {}
try {
  DocumentScanner = require('react-native-document-scanner-plugin').default;
} catch {}
try {
  PdfThumbnail = require('react-native-pdf-thumbnail').default;
} catch {}

export type PickSource = 'camera' | 'library' | 'file';

export type PickResult = {
  pageImageUris: string[];
  originalPdfLocalUri: string | null;
};

// Minimal base64 -> Uint8Array, shared by the new-template flow
// (ScanCertScreen) and the append-pages flow (CertEditorScreen).
export function decodeBase64(b64: string): Uint8Array {
  const bin = (globalThis as any).atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function pickPages(source: PickSource): Promise<PickResult | null> {
  if (source === 'camera') {
    if (DocumentScanner) {
      try {
        const result = await DocumentScanner.scanDocument({
          croppedImageQuality: 90,
          maxNumDocuments: 24,
        });
        const scanned: string[] = result?.scannedImages ?? [];
        if (!scanned.length) return null;
        return { pageImageUris: scanned, originalPdfLocalUri: null };
      } catch {
        // Drop through to plain camera below.
      }
    }
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera access needed', 'Allow camera access in Settings to scan a cert.');
      return null;
    }
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.6,
    });
    if (r.canceled || !r.assets?.[0]) return null;
    return { pageImageUris: [r.assets[0].uri], originalPdfLocalUri: null };
  }

  if (source === 'library') {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      selectionLimit: 24,
      orderedSelection: true,
      quality: 0.5,
    });
    if (r.canceled || !r.assets?.length) return null;
    return { pageImageUris: r.assets.map((a) => a.uri), originalPdfLocalUri: null };
  }

  // source === 'file'
  if (!DocumentPicker) {
    Alert.alert(
      'PDF picker not available yet',
      'PDF file picking needs the next native rebuild. Use Take Photo or Pick from Library.',
    );
    return null;
  }
  const r = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/*'],
    copyToCacheDirectory: true,
    multiple: true,
  });
  if (r.canceled || !r.assets?.length) return null;
  const anyPdf = r.assets.some((a: any) => a.mimeType === 'application/pdf');
  if (anyPdf && r.assets.length > 1) {
    Alert.alert(
      'One PDF at a time',
      'Pick a single PDF, or pick multiple images. Mixing them needs a separate flow.',
    );
    return null;
  }
  if (anyPdf) {
    if (!PdfThumbnail) {
      Alert.alert(
        'PDF rasterizer not available',
        'Rebuild the dev client to enable PDF page import. Use Take Photo for now.',
      );
      return null;
    }
    const pdfUri = r.assets[0].uri;
    const thumbs = await PdfThumbnail.generateAllPages(pdfUri, 80);
    if (!thumbs?.length) {
      Alert.alert('Empty PDF', 'That PDF has no pages.');
      return null;
    }
    return {
      pageImageUris: thumbs.map((t: any) => t.uri),
      originalPdfLocalUri: pdfUri,
    };
  }
  return { pageImageUris: r.assets.map((a: any) => a.uri), originalPdfLocalUri: null };
}

export function offerSourceSheet(onPick: (s: PickSource) => void) {
  Alert.alert('Add pages', 'How do you want to add them?', [
    { text: 'Scan with camera', onPress: () => onPick('camera') },
    { text: 'Pick from library', onPress: () => onPick('library') },
    { text: 'Pick from Files', onPress: () => onPick('file') },
    { text: 'Cancel', style: 'cancel' },
  ]);
}
