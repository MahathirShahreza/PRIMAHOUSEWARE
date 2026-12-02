import { render } from 'preact';
import { X } from 'lucide-preact';
import { S, useStore } from './store.js';
import { num, parseNum, compact, STATUS_LABEL, dmyHm } from './lib/util.js';
import { isNative } from './lib/platform.js';
import { pdfReceipt } from './lib/exportData.js';

export const Thumb = ({ p, lg }) => (
  <div class={'thumb' + (lg ? ' lg' : '')}>{p.photo ? <img src={p.photo} alt="" loading="lazy" /> : (p.name || '?').trim().charAt(0).toUpperCase()}</div>
);
export const StatusBadge = ({ status }) => <span class={'badge ' + status}>{STATUS_LABEL[status]}</span>;

export function Modal({ title, onClose, children }) {
  return (
    <div class="ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="sheet">
        <h2>{title}<button class="btn sm icon x" onClick={onClose} aria-label="Tutup"><X size={20} /></button></h2>
        {children}
      </div>
    </div>
  );
}
export const Field = ({ label, hint, children }) => (
  <div class="fld">{label && <label>{label}</label>}{children}{hint && <div class="hint">{hint}</div>}</div>
);
export const MoneyInput = ({ value, onChange, ...rest }) => (
  <input class="in" inputMode="numeric" value={value ? num(value) : ''} onInput={(e) => onChange(parseNum(e.target.value))} {...rest} />
);
export const Empty = ({ icon: I, text, children }) => (
  <div class="empty">{I && <I size={46} />}<div>{text}</div>{children}</div>
);

export function Toasts() {
  const s = useStore();
  return <div class="toasts">{s.toasts.map((t) => <div key={t.id} class={'toast ' + t.kind}>{t.msg}</div>)}</div>;
}
export function ConfirmDialog() {
  const s = useStore(); const c = s.confirm;
  if (!c) return null;
  return (
    <div class="ov" style="z-index:80" onClick={(e) => e.target === e.currentTarget && c.done(false)}>
      <div class="sheet">
        <h2>{c.title}</h2>
        <p style="margin:0 0 18px;color:#334155">{c.msg}</p>
        <div class="btns"><button class="btn" onClick={() => c.done(false)}>Batal</button>
          <button class={'btn ' + (c.danger ? 'danger' : 'pri')} onClick={() => c.done(true)}>{c.okLabel}</button></div>
      </div>
    </div>
  );
}

export function BarChart({ data }) {
  const W = 320, H = 156, pad = 22, max = Math.max(1, ...data.map((d) => d.value)), bw = (W - 20) / data.length;
  return (
    <svg class="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik penjualan">
      {data.map((d, i) => {
        const bh = Math.max(3, (d.value / max) * (H - pad - 26)), w = bw * 0.7, x = 10 + i * bw + bw * 0.15, y = H - pad - bh;
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={bh} rx="7" fill={d.today ? '#0f766e' : '#99f6e4'} />
            <text x={x + w / 2} y={y - 5} font-size="10" text-anchor="middle" fill="#475569" font-weight="700">{d.value ? compact(d.value) : ''}</text>
            <text x={x + w / 2} y={H - 6} font-size="10" text-anchor="middle" fill={d.today ? '#0f766e' : '#64748b'} font-weight={d.today ? 800 : 600}>{d.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function ReceiptView({ sale, st }) {
  const Rw = ({ a, b, bold }) => <div class="rw" style={bold ? 'font-weight:700;font-size:14px' : ''}><span>{a}</span><span>{b}</span></div>;
  return (
    <div class="receipt">
      <div class="c"><b style="font-size:15px">{st.storeName}</b></div>
      {st.address && <div class="c">{st.address}</div>}
      {st.phone && <div class="c">{st.phone}</div>}
      <div class="ln" />
      <div>No   : {sale.no}</div><div>Waktu: {dmyHm(sale.at)}</div><div>Kasir: {sale.cashier || '-'}</div>
      <div class="ln" />
      {sale.items.map((it, i) => (<div key={i}><b>{it.name}</b><Rw a={`${it.qty} x ${num(it.price)}`} b={num(it.qty * it.price)} /></div>))}
      <div class="ln" />
      <Rw a="Subtotal" b={num(sale.subtotal)} />
      {sale.discount ? <Rw a="Diskon" b={'-' + num(sale.discount)} /> : null}
      <Rw a="TOTAL" b={num(sale.total)} bold />
      <Rw a={`Bayar (${sale.method})`} b={num(sale.paid)} />
      {sale.method === 'Tunai' && <Rw a="Kembali" b={num(sale.change)} />}
      <div class="ln" />
      {sale.voided && <div class="c"><b>*** DIBATALKAN ***</b></div>}
      <div class="c">{st.footer}</div>
    </div>
  );
}

// Web/laptop: dialog cetak browser (ukuran kertas mengikuti pengaturan). Aplikasi HP: PDF struk untuk dibagikan/dicetak.
export async function printReceipt(sale, st) {
  if (isNative()) return pdfReceipt(sale, st);
  render(<ReceiptView sale={sale} st={st} />, document.getElementById('print-root'));
  let style = document.getElementById('pg');
  if (!style) { style = document.createElement('style'); style.id = 'pg'; document.head.appendChild(style); }
  style.textContent = `@page{size:${Number(st.paper) === 80 ? 80 : 58}mm auto;margin:0}`;
  setTimeout(() => window.print(), 80);
}
