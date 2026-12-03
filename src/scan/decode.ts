// Browser glue for barcode scanning. Frames are decoded on this device only: no canvas export,
// no network call in this file. ZXing is loaded by dynamic import so it stays out of the main bundle.
import { normalizeBarcode } from '../lib/barcode';

export interface ScanHandle {
  /** Stops decoding and every camera track. Safe to call more than once. */
  stop: () => void;
}

/**
 * Starts the camera (rear camera when there is one) in `video` and calls `onBarcode` once with the
 * first valid EAN-13 / EAN-8 / UPC-A (as a normalised GTIN). Rejects when the camera is unavailable
 * or permission is denied.
 */
export async function startScan(
  video: HTMLVideoElement,
  onBarcode: (gtin: string) => void,
): Promise<ScanHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment' },
  });
  let stopped = false;
  let controls: { stop: () => void } | null = null;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    controls?.stop();
    stream.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
  };
  try {
    video.srcObject = stream;
    const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
      import('@zxing/browser'),
      import('@zxing/library'),
    ]);
    const hints = new Map<number, unknown>();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
    ]);
    const reader = new BrowserMultiFormatReader(hints as Map<never, never>);
    const c = await reader.decodeFromVideoElement(video, (result) => {
      if (stopped || !result) return;
      const gtin = normalizeBarcode(result.getText());
      if (gtin === null) return;
      stop();
      onBarcode(gtin);
    });
    controls = c;
    if (stopped) c.stop();
  } catch (e) {
    stop();
    throw e;
  }
  return { stop };
}
