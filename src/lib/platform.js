import { Capacitor } from '@capacitor/core';
export const isNative = () => { try { return Capacitor.isNativePlatform(); } catch { return false; } };

const blobToBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(blob);
});

// Simpan/bagikan file. Di aplikasi HP: tulis ke cache lalu buka menu "Bagikan" (simpan ke Drive, WhatsApp, cetak, dll).
// Di web/laptop: unduh biasa.
export async function saveFile(filename, blob) {
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const data = await blobToBase64(blob);
    const r = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
    await Share.share({ title: filename, url: r.uri, dialogTitle: 'Simpan / bagikan file' });
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function beep() {
  try {
    const C = window.AudioContext || window.webkitAudioContext; const c = new C();
    const o = c.createOscillator(), g = c.createGain();
    o.type = 'square'; o.frequency.value = 1000; g.gain.value = 0.08;
    o.connect(g); g.connect(c.destination); o.start(); setTimeout(() => { o.stop(); c.close(); }, 120);
  } catch { /* abaikan */ }
  try { navigator.vibrate && navigator.vibrate(60); } catch { /* abaikan */ }
}

// Kecilkan foto ke JPEG maks 480px supaya hemat penyimpanan.
export function resizeImage(file, max = 480, quality = 0.72) {
  return new Promise((res, rej) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Foto tidak bisa dibaca')); };
    img.src = url;
  });
}
