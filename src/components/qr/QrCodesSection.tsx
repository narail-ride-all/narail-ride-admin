import React, { useEffect, useState, useCallback } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  RotateCcw,
} from 'lucide-react';

interface StickerConfig {
  id: 'user' | 'driver';
  title: string;
  subtitle: string;
  path: '/user' | '/driver';
  filename: string;
  accentHex: string;
  ctaHint: string;
}

const STICKERS: StickerConfig[] = [
  {
    id: 'user',
    title: 'নড়াইল রাইড — যাত্রী অ্যাপ',
    subtitle: 'User App · রাইড বুক করতে স্ক্যান করুন',
    path: '/user',
    filename: 'narail-ride-user-qr.png',
    accentHex: '#16a34a',
    ctaHint: 'স্ক্যান করে সরাসরি "অ্যাপ ইনস্টল করুন" বাটনে চাপ দিন',
  },
  {
    id: 'driver',
    title: 'নড়াইল রাইড — ড্রাইভার অ্যাপ',
    subtitle: 'Driver / Rider App · রাইডার হিসেবে যোগ দিতে স্ক্যান করুন',
    path: '/driver',
    filename: 'narail-ride-driver-qr.png',
    accentHex: '#15803d',
    ctaHint: 'স্ক্যান করে ড্রাইভার অ্যাপ খুলুন ও হোম স্ক্রিনে ইনস্টল করুন',
  },
];

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) {
    return typeof window !== 'undefined' ? window.location.origin : '';
  }
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function generateStickerPng(
  config: StickerConfig,
  fullUrl: string
): Promise<string> {
  const qrDataUrl = await QRCode.toDataURL(fullUrl, {
    width: 680,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const width = 1080;
  const height = 1380;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  // Outer white background with green sticker border
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 48);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = config.accentHex;
  ctx.stroke();

  // Top header band
  ctx.save();
  drawRoundedRect(ctx, 28, 28, width - 56, 280, 48);
  ctx.clip();
  ctx.fillStyle = config.accentHex;
  ctx.fillRect(28, 28, width - 56, 280);
  ctx.fillRect(28, 220, width - 56, 88);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#dcfce7';
  ctx.font = '600 34px "Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  ctx.fillText('NARAIL RIDE', width / 2, 118);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 58px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(config.title, width / 2, 196);

  ctx.fillStyle = '#f0fdf4';
  ctx.font = '500 30px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(config.subtitle, width / 2, 260);

  // QR Frame
  const qrSize = 660;
  const qrX = (width - qrSize) / 2;
  const qrY = 368;
  drawRoundedRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 36);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e2e8f0';
  ctx.stroke();

  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Bottom callout text
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 36px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText('মোবাইল ক্যামেরা দিয়ে স্ক্যান করুন', width / 2, 1138);

  ctx.fillStyle = '#15803d';
  ctx.font = '600 28px "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(config.ctaHint, width / 2, 1196);

  // URL footer
  ctx.fillStyle = '#475569';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  const displayUrl = fullUrl.length > 52 ? `${fullUrl.slice(0, 49)}...` : fullUrl;
  ctx.fillText(displayUrl, width / 2, 1270);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px "Hind Siliguri", sans-serif';
  ctx.fillText('ইজিবাইক · সিএনজি · বাসস্ট্যান্ড · দোকানের স্টিকার', width / 2, 1316);

  return canvas.toDataURL('image/png');
}

export const QrCodesSection: React.FC<{
  onNotify?: (message: string, kind?: 'success' | 'error') => void;
}> = ({ onNotify }) => {
  const defaultOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const [baseUrlInput, setBaseUrlInput] = useState(defaultOrigin);
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cleanBaseUrl = normalizeBaseUrl(baseUrlInput);

  useEffect(() => {
    let active = true;
    const renderAll = async () => {
      const next: Record<string, string> = {};
      for (const item of STICKERS) {
        const targetUrl = `${cleanBaseUrl}${item.path}`;
        try {
          next[item.id] = await QRCode.toDataURL(targetUrl, {
            width: 520,
            margin: 2,
            errorCorrectionLevel: 'H',
            color: { dark: '#0f172a', light: '#ffffff' },
          });
        } catch (err) {
          console.error('QR generation failed:', err);
        }
      }
      if (active) setQrImages(next);
    };
    renderAll();
    return () => {
      active = false;
    };
  }, [cleanBaseUrl]);

  const handleDownload = useCallback(
    async (config: StickerConfig) => {
      const fullUrl = `${cleanBaseUrl}${config.path}`;
      setDownloadingId(config.id);
      try {
        const pngDataUrl = await generateStickerPng(config, fullUrl);
        const link = document.createElement('a');
        link.href = pngDataUrl;
        link.download = config.filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        onNotify?.(`${config.title} QR স্টিকার ডাউনলোড হয়েছে।`);
      } catch (err) {
        console.error('Sticker download failed:', err);
        onNotify?.('QR স্টিকার ডাউনলোড করতে সমস্যা হয়েছে।', 'error');
      } finally {
        setDownloadingId(null);
      }
    },
    [cleanBaseUrl, onNotify]
  );

  const handleCopy = useCallback(
    async (config: StickerConfig) => {
      const fullUrl = `${cleanBaseUrl}${config.path}`;
      try {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedId(config.id);
        setTimeout(() => setCopiedId((prev) => (prev === config.id ? null : prev)), 2500);
        onNotify?.('লিংক কপি হয়েছে।');
      } catch {
        onNotify?.('লিংক কপি করা যায়নি।', 'error');
      }
    },
    [cleanBaseUrl, onNotify]
  );

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Control Toolbar (hidden when printing) */}
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-1.5">
            <label
              htmlFor="qr-base-url"
              className="block text-xs font-semibold text-slate-600"
            >
              QR কোডের লাইভ ডোমেইন লিংক (অটোমেটিক বর্তমান ডোমেইন)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="qr-base-url"
                type="url"
                value={baseUrlInput}
                onChange={(e) => setBaseUrlInput(e.target.value)}
                placeholder="https://narail-ride.netlify.app"
                className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-green-600 focus:outline-none min-h-[44px]"
              />
              {baseUrlInput !== defaultOrigin && (
                <button
                  type="button"
                  onClick={() => setBaseUrlInput(defaultOrigin)}
                  title="বর্তমান ডোমেইন ব্যবহার করুন"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  রিসেট
                </button>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Printer className="h-4 w-4 shrink-0" />
            স্টিকার প্রিন্ট করুন (Print)
          </button>
        </div>

        <p className="text-xs text-slate-500">
          ইজিবাইক, সিএনজি, বাসস্ট্যান্ড বা দোকানে লাগানোর জন্য নিচের হাই-রেজুলেশন QR স্টিকারগুলো PNG হিসেবে ডাউনলোড বা সরাসরি প্রিন্ট করুন। স্ক্যান করলেই সরাসরি সংশ্লিষ্ট অ্যাপের পেজ ও &quot;অ্যাপ ইনস্টল করুন&quot; বাটন খুলবে।
        </p>
      </div>

      {/* Printable Sticker Grid */}
      <div className="print-only-grid grid grid-cols-1 md:grid-cols-2 gap-6">
        {STICKERS.map((sticker) => {
          const fullUrl = `${cleanBaseUrl}${sticker.path}`;
          const qrSrc = qrImages[sticker.id];
          const isDownloading = downloadingId === sticker.id;
          const isCopied = copiedId === sticker.id;

          return (
            <article
              key={sticker.id}
              className="print-sticker rounded-2xl border-2 border-green-600 bg-white overflow-hidden flex flex-col"
            >
              {/* Sticker Brand Header */}
              <div
                className="px-6 py-5 text-center text-white"
                style={{ backgroundColor: sticker.accentHex }}
              >
                <p className="text-[11px] font-semibold tracking-widest text-green-100">
                  NARAIL RIDE
                </p>
                <h3 className="mt-1 text-xl font-bold">{sticker.title}</h3>
                <p className="mt-0.5 text-xs text-green-50">{sticker.subtitle}</p>
              </div>

              {/* QR Display */}
              <div className="p-6 flex-1 flex flex-col items-center text-center">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 w-full max-w-[260px] aspect-square flex items-center justify-center">
                  {qrSrc ? (
                    <img
                      src={qrSrc}
                      alt={`${sticker.title} QR Code`}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">
                      QR তৈরি হচ্ছে...
                    </span>
                  )}
                </div>

                <p className="mt-4 text-sm font-bold text-slate-900">
                  ক্যামেরা দিয়ে স্ক্যান করুন
                </p>
                <p className="mt-1 text-xs font-medium text-green-700 max-w-xs">
                  {sticker.ctaHint}
                </p>

                <p className="mt-3 text-[11px] font-mono text-slate-500 break-all">
                  {fullUrl}
                </p>
              </div>

              {/* Card Action Bar (hidden when printing) */}
              <div className="no-print border-t border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!qrSrc || isDownloading}
                  onClick={() => handleDownload(sticker)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
                >
                  <Download className="h-4 w-4 shrink-0" />
                  {isDownloading ? 'তৈরি হচ্ছে...' : 'Download PNG'}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopy(sticker)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer min-h-[44px] whitespace-nowrap"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-4 w-4 text-green-700" />
                      কপি হয়েছে
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      কপি
                    </>
                  )}
                </button>

                <a
                  href={fullUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors min-h-[44px] whitespace-nowrap"
                  title="নতুন ট্যাবে খুলুন"
                >
                  <ExternalLink className="h-4 w-4" />
                  খুলুন
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
