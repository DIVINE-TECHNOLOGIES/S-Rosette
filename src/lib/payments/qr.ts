import "server-only";
import QRCode from "qrcode";

/** Render text as a QR code PNG data URL (server-side; nothing is sent to third parties). */
export function renderQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, { errorCorrectionLevel: "M", margin: 2, width: 320 });
}
