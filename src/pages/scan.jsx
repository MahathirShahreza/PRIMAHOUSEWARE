import { useState, useEffect, useRef } from 'preact/hooks';
import { ScanLine, Keyboard, ShoppingCart, PackagePlus, Pencil, Plus } from 'lucide-preact';
import { useStore, findByCode, cartAdd, go, toast } from '../store.js';
import { beep } from '../lib/platform.js';
import { Modal, Empty } from '../ui.jsx';
import { Insight, StockSheet } from './insight.jsx';

export function Scanner({ onCode, children }) {
  const vid = useRef(); const cb = useRef(onCode); cb.current = onCode;
  const [err, setErr] = useState('');
  useEffect(() => {
    let ctl, stopped = false;
    (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('Kamera tidak tersedia di sini (butuh aplikasi HP atau HTTPS).');
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const { DecodeHintType, BarcodeFormat } = await import('@zxing/library');
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.QR_CODE]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 120 });
        ctl = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }, vid.current, (res) => {
          if (res && !stopped) cb.current(res.getText());
        });
        if (stopped) ctl.stop();
      } catch (e) {
        setErr(e && e.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan, atau ketik kodenya manual.' : (e.message || 'Kamera gagal dibuka'));
      }
    })();
    return () => { stopped = true; try { ctl && ctl.stop(); } catch { /* abaikan */ } };
  }, []);
  return (
    <div class="scanbox">
      <video ref={vid} muted playsInline />
      <div class="frame" /><div class="laser" />
      {children}
      <div class="msg">{err || 'Arahkan kamera ke barcode'}</div>
    </div>
  );
}

// Dialog scan. continuous=true: tetap terbuka & memanggil onCode untuk setiap barang (dipakai di Kasir).
export function ScanModal({ onCode, onClose, continuous, title = 'Scan barcode' }) {
  const last = useRef({ c: '', t: 0 });
  const [info, setInfo] = useState('');
  const [manual, setManual] = useState('');
  const handle = (c) => {
    const t = Date.now();
    if (last.current.c === c && t - last.current.t < 1800) return;
    last.current = { c, t }; beep();
    const msg = onCode(c);
    if (continuous) { setInfo(typeof msg === 'string' ? msg : c); } else onClose();
  };
  return (
    <Modal title={title} onClose={onClose}>
      <Scanner onCode={handle}>{info && <div class="lastscan">{info}</div>}</Scanner>
      <form class="inrow" style="margin-top:12px" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { handle(manual.trim()); setManual(''); } }}>
        <input class="in" placeholder="…atau ketik / tembak kode di sini" value={manual} onInput={(e) => setManual(e.target.value)} />
        <button class="btn pri" type="submit">OK</button>
      </form>
      {continuous && <button class="btn block" style="margin-top:12px" onClick={onClose}>Selesai scan</button>}
    </Modal>
  );
}

export default function ScanPage() {
  const s = useStore();
  const [code, setCode] = useState(''), [on, setOn] = useState(true), [manual, setManual] = useState(''), [sheet, setSheet] = useState(null);
  const last = useRef({ c: '', t: 0 });
  const handle = (c) => {
    const t = Date.now(); if (last.current.c === c && t - last.current.t < 2000) return;
    last.current = { c, t }; beep(); setCode(c); setOn(false);
  };
  const p = code ? findByCode(code) : null;
  const again = () => { setCode(''); setOn(true); };
  return (
    <div>
      {on && <Scanner onCode={handle} />}
      {on && (
        <form class="inrow" style="margin:12px 0" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) { handle(manual.trim()); setManual(''); } }}>
          <input class="in" placeholder="Ketik kode barang / tembak dengan scanner" value={manual} onInput={(e) => setManual(e.target.value)} />
          <button class="btn pri" type="submit">Cari</button>
        </form>
      )}
      {!on && p && <>
        <Insight p={p} />
        <div class="btns" style="margin-bottom:10px">
          <button class="btn pri" onClick={() => { cartAdd(p.id); toast('Masuk keranjang'); }}><ShoppingCart size={20} />Ke keranjang</button>
          <button class="btn soft" onClick={() => setSheet('in')}><PackagePlus size={20} />Stok masuk</button>
        </div>
        <div class="btns"><button class="btn" onClick={() => go('product/' + p.id)}><Pencil size={20} />Edit barang</button>
          <button class="btn" onClick={() => go('pos')}>Buka kasir</button></div>
      </>}
      {!on && !p && (
        <div class="card"><Empty icon={ScanLine} text={`Kode “${code}” belum terdaftar.`}>
          <div class="btns" style="margin-top:14px"><button class="btn pri" onClick={() => go('product/new', { code })}><Plus size={20} />Tambah barang baru</button></div>
        </Empty></div>
      )}
      {!on && <button class="btn block" style="margin-top:12px" onClick={again}><ScanLine size={20} />Scan lagi</button>}
      {on && <div class="card flat muted sm">Tips: scan barcode untuk langsung melihat stok, harga, untung, kecepatan jual, dan saran belanja. Scanner Bluetooth/USB juga bisa dipakai di kolom ketik.</div>}
      {sheet && p && <StockSheet p={p} mode={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
