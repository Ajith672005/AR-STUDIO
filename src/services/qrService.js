import QRCode from 'qrcode';

const QR_OPTIONS = {
  errorCorrectionLevel: 'Q',
  margin: 4,
  width: 1024,
  color: {
    dark: '#28231FFF',
    light: '#FFFCF6FF',
  },
};

export async function renderQrToCanvas(canvas, url, options = {}) {
  if (!canvas || !url) throw new Error('Nothing to draw.');
  await QRCode.toCanvas(canvas, url, { ...QR_OPTIONS, ...options });
  // qrcode sets inline width/height styles of 1024px on the canvas. Tailwind's
  // max-width then shrinks only the width, which stretches the QR vertically.
  // Remove the inline sizes so the CSS classes control the preview.
  canvas.style.removeProperty('width');
  canvas.style.removeProperty('height');
  return canvas;
}

export async function createQrDataUrl(url, options = {}) {
  return QRCode.toDataURL(url, { ...QR_OPTIONS, ...options });
}

export async function downloadQrPng(url, filename = 'ar-studio-qr.png', options = {}) {
  const dataUrl = await createQrDataUrl(url, options);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function createQrSvg(url, options = {}) {
  return QRCode.toString(url, {
    ...QR_OPTIONS,
    ...options,
    type: 'svg',
  });
}
