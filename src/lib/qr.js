import { useEffect, useRef, useState } from 'react';

/**
 * Reads QR codes from the back camera into a <video>. Uses the browser's own BarcodeDetector where
 * there is one (Chrome on Android) and jsQR on a small canvas everywhere else (iPhone Safari).
 * Needs a secure page and camera permission. status: starting | scanning | error.
 */
export function useQrScanner(active, onRead) {
  const videoRef = useRef(null);
  const [state, setState] = useState({ status: 'starting', error: '' });
  const read = useRef(onRead);
  read.current = onRead;

  useEffect(() => {
    if (!active) return undefined;
    let stream = null;
    let stopped = false;
    let timer = null;

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
        setState({ status: 'error', error: 'This browser can’t open the camera here. Type the room code instead.' });
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (err) {
        const blocked = err?.name === 'NotAllowedError';
        setState({ status: 'error', error: blocked ? 'Camera is blocked. Allow it for this site, or type the room code.' : 'No camera found. Type the room code instead.' });
        return;
      }
      if (stopped) return stream.getTracks().forEach((t) => t.stop());
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      video.setAttribute('playsinline', '');
      video.muted = true;
      await video.play().catch(() => {});
      setState({ status: 'scanning', error: '' });

      const detector = 'BarcodeDetector' in window ? await makeDetector() : null;
      const jsQR = detector ? null : (await import('jsqr')).default;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      const tick = async () => {
        if (stopped) return;
        if (video.readyState >= 2 && video.videoWidth) {
          let text = null;
          if (detector) {
            const codes = await detector.detect(video).catch(() => []);
            text = codes[0]?.rawValue ?? null;
          } else {
            // Scan the centre square at up to 480px: fast enough for older phones, large enough to read.
            const side = Math.min(video.videoWidth, video.videoHeight);
            const size = Math.min(480, side);
            canvas.width = canvas.height = size;
            ctx.drawImage(video, (video.videoWidth - side) / 2, (video.videoHeight - side) / 2, side, side, 0, 0, size, size);
            const img = ctx.getImageData(0, 0, size, size);
            text = jsQR(img.data, size, size, { inversionAttempts: 'dontInvert' })?.data ?? null;
          }
          if (text && !stopped && read.current(text) === true) return; // the reader returns true to stop
        }
        timer = setTimeout(tick, 120);
      };
      tick();
    }

    start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      setState({ status: 'starting', error: '' });
    };
  }, [active]);

  return { videoRef, ...state };
}

async function makeDetector() {
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats?.();
    if (formats && !formats.includes('qr_code')) return null;
    return new window.BarcodeDetector({ formats: ['qr_code'] });
  } catch {
    return null;
  }
}
