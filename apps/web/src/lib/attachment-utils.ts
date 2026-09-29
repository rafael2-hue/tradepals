/** Email attachment helpers for the Inbox (WEB-189) — client-only. */

export type OutgoingAttachment = { filename: string; mimeType: string; content: string }; // content = base64

/** Read a picked File into a base64 attachment payload for gmail-send. */
export function readFileAsAttachment(file: File): Promise<OutgoingAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.slice(result.indexOf(",") + 1) : result;
      resolve({ filename: file.name, mimeType: file.type || "application/octet-stream", content: base64 });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function base64urlToBytes(data: string): Uint8Array {
  const b64 = data.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

/** Turn the base64url data from gmail-attachment into a real download. */
export function downloadBase64(filename: string, mimeType: string, base64url: string) {
  const bytes = base64urlToBytes(base64url);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType || "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "attachment";
  a.click();
  URL.revokeObjectURL(url);
}

export function formatBytes(n: number): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
