import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { toPng } from 'html-to-image';

/**
 * Returns true when running inside the installed Capacitor Android / iOS shell.
 */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (Capacitor.isNativePlatform()) return true;
  } catch {
    // ignore unavailable bridge
  }
  const win = window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  };
  if (win.Capacitor?.isNativePlatform?.()) return true;
  const platform = win.Capacitor?.getPlatform?.();
  return platform === 'android' || platform === 'ios';
}

function sanitizeSafeFilename(name: string, fallback = 'ala-mizan-file'): string {
  const cleaned = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return cleaned || fallback;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('blob_read_failed'));
    reader.readAsDataURL(blob);
  });
}

function webDownloadBlob(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Exports a UTF-8 text file (such as .almizan.enc encrypted backup or .html sheet).
 * Uses Capacitor Filesystem + Share on Android APK, standard download on Web.
 */
export async function exportTextFile(opts: {
  filename: string;
  content: string;
  mime?: string;
  title?: string;
}): Promise<'shared' | 'downloaded'> {
  const safeName = sanitizeSafeFilename(opts.filename, 'ala-mizan-backup.txt');
  const mime = opts.mime || 'application/octet-stream';

  if (isNativeApp()) {
    const written = await Filesystem.writeFile({
      path: safeName,
      data: opts.content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    await Share.share({
      title: opts.title || safeName,
      files: [written.uri],
      dialogTitle: 'حفظ أو مشاركة الملف',
    });
    return 'shared';
  }

  webDownloadBlob(safeName, new Blob([opts.content], { type: mime }));
  return 'downloaded';
}

/**
 * Exports a binary Blob (e.g., Vault PDF/image/document).
 * Uses Capacitor Filesystem + Share on Android APK, standard download on Web.
 */
export async function exportBlobFile(opts: {
  filename: string;
  blob: Blob;
  title?: string;
}): Promise<'shared' | 'downloaded'> {
  const safeName = sanitizeSafeFilename(opts.filename, 'document');

  if (isNativeApp()) {
    const base64 = await blobToBase64(opts.blob);
    const written = await Filesystem.writeFile({
      path: safeName,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: opts.title || safeName,
      files: [written.uri],
      dialogTitle: 'حفظ أو مشاركة المستند',
    });
    return 'shared';
  }

  webDownloadBlob(safeName, opts.blob);
  return 'downloaded';
}

/**
 * Exports a data URL (e.g., crisp white A4 PNG from html-to-image).
 * Uses Capacitor Filesystem + Share on Android APK, standard download on Web.
 */
export async function exportDataUrlFile(opts: {
  filename: string;
  dataUrl: string;
  title?: string;
}): Promise<'shared' | 'downloaded'> {
  const safeName = sanitizeSafeFilename(opts.filename, 'ala-mizan-document.png');

  if (isNativeApp()) {
    const commaIdx = opts.dataUrl.indexOf(',');
    const base64 = commaIdx >= 0 ? opts.dataUrl.slice(commaIdx + 1) : opts.dataUrl;
    const written = await Filesystem.writeFile({
      path: safeName,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: opts.title || safeName,
      files: [written.uri],
      dialogTitle: 'حفظ أو طباعة أو مشاركة الورقة A4',
    });
    return 'shared';
  }

  const link = document.createElement('a');
  link.download = safeName;
  link.href = opts.dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return 'downloaded';
}

/**
 * Shares plain text via native Android Share sheet, Web Share API, or clipboard fallback.
 */
export async function sharePlainText(opts: {
  title: string;
  text: string;
}): Promise<'shared' | 'copied'> {
  if (isNativeApp()) {
    try {
      await Share.share({ title: opts.title, text: opts.text, dialogTitle: 'مشاركة النص' });
      return 'shared';
    } catch {
      // fall through to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: opts.title, text: opts.text });
      return 'shared';
    } catch {
      // fall through to clipboard
    }
  }
  await navigator.clipboard.writeText(opts.text);
  return 'copied';
}

/**
 * Prints on desktop/mobile Web via window.print().
 * Inside Capacitor Android APK, where window.print() is unreliable, exports a crisp
 * white A4 PNG and opens the native Android Share/Print sheet (or falls back to sharing HTML).
 */
export async function printOrShareElement(opts: {
  node: HTMLElement | null;
  filename: string;
  title: string;
}): Promise<'printed' | 'shared'> {
  if (!isNativeApp()) {
    window.print();
    return 'printed';
  }

  if (opts.node) {
    if ('fonts' in document && document.fonts?.ready) {
      await document.fonts.ready;
    }
    try {
      const dataUrl = await toPng(opts.node, {
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        cacheBust: true,
        skipAutoScale: true,
        filter: (el) => !(el instanceof HTMLElement && el.dataset.exportHidden === 'true'),
      });
      await exportDataUrlFile({
        filename: opts.filename.endsWith('.png') ? opts.filename : `${opts.filename}.png`,
        dataUrl,
        title: opts.title,
      });
      return 'shared';
    } catch {
      // fallback to clean printable HTML export below
    }
  }

  const htmlContent = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${opts.title}</title><style>body{font-family:Georgia,serif;background:#fff;color:#000;padding:24px;direction:rtl;line-height:1.8;}@page{size:A4 portrait;margin:12mm;}</style></head><body>${opts.node?.innerHTML || ''}</body></html>`;
  await exportTextFile({
    filename: opts.filename.replace(/\.png$/i, '') + '.html',
    content: htmlContent,
    mime: 'text/html;charset=utf-8',
    title: opts.title,
  });
  return 'shared';
}
