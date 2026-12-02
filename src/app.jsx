import { useState, useEffect } from 'preact/hooks';
import { House, ShoppingCart, ScanLine, Package, Menu, Receipt, ChartColumn, Truck, ClipboardList, Settings as Cog, LogOut, Lock, User } from 'lucide-preact';
import { useStore, login, logout, go, S } from './store.js';
import { Toasts, ConfirmDialog, Field } from './ui.jsx';
import Dashboard from './pages/dashboard.jsx';
import Pos from './pages/pos.jsx';
import ScanPage from './pages/scan.jsx';
import Products from './pages/products.jsx';
import ProductPage from './pages/product.jsx';
import Sales from './pages/sales.jsx';
import Reports from './pages/reports.jsx';
import Suppliers from './pages/suppliers.jsx';
import Shopping from './pages/shopping.jsx';
import SettingsPage from './pages/settings.jsx';

const NAV = [
  ['dashboard', 'Beranda', House], ['pos', 'Kasir', ShoppingCart], ['scan', 'Scan & Analisa', ScanLine], ['products', 'Barang', Package],
  ['sales', 'Transaksi', Receipt], ['reports', 'Laporan', ChartColumn], ['shopping', 'Daftar Belanja', ClipboardList], ['suppliers', 'Supplier', Truck], ['settings', 'Pengaturan', Cog],
];
const TITLE = { dashboard: 'Beranda', pos: 'Kasir', scan: 'Scan & Analisa', products: 'Barang', product: 'Detail Barang', sales: 'Riwayat Transaksi', reports: 'Laporan Penjualan', shopping: 'Daftar Belanja', suppliers: 'Supplier', settings: 'Pengaturan', menu: 'Menu' };

function useHash() {
  const [hs, set] = useState(location.hash);
  useEffect(() => { const f = () => { set(location.hash); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return hs;
}

function Login() {
  const s = useStore();
  const [u, setU] = useState(''), [p, setP] = useState(''), [err, setErr] = useState('');
  const submit = (e) => { e.preventDefault(); if (!login(u, p)) setErr('Username atau password salah'); };
  return (
    <div class="login"><form class="box" onSubmit={submit}>
      <img class="logo" src="./icon-192.png" alt="" />
      <h1>{s.settings.storeName}</h1><p>Kasir & Inventory — silakan masuk</p>
      <Field label="Username"><input class="in" autoCapitalize="none" autoComplete="username" value={u} onInput={(e) => { setU(e.target.value); setErr(''); }} /></Field>
      <Field label="Password"><input class="in" type="password" autoComplete="current-password" value={p} onInput={(e) => { setP(e.target.value); setErr(''); }} /></Field>
      {err && <div class="warnbox" style="background:var(--badL);color:var(--bad)">{err}</div>}
      <button class="btn pri block" type="submit">Masuk</button>
    </form></div>
  );
}

export function App() {
  const s = useStore();
  const hash = useHash();
  if (!s.ready) return <div class="login"><div class="box center">Memuat…</div></div>;
  if (s.loadError) return <div class="login"><div class="box"><h1>Data gagal dibuka</h1><p>{s.loadError}</p><button class="btn pri block" onClick={() => location.reload()}>Coba lagi</button></div></div>;
  if (!s.user) return <><Login /><Toasts /></>;
  const [route, arg] = (hash.replace(/^#\/?/, '') || 'dashboard').split('/');
  const pages = { dashboard: Dashboard, pos: Pos, scan: ScanPage, products: Products, sales: Sales, reports: Reports, shopping: Shopping, suppliers: Suppliers, settings: SettingsPage, menu: MenuPage };
  const Page = route === 'product' ? null : pages[route] || Dashboard;
  const cartN = s.cart.reduce((a, c) => a + c.qty, 0);
  const tab = (id, label, I) => <a class={'tab' + (route === id ? ' on' : '')} href={'#/' + id}><I size={23} />{label}</a>;
  return (
    <div class="app">
      <aside class="side">
        <div class="brand"><img src="./icon-192.png" alt="" />{s.settings.storeName}</div>
        {NAV.map(([id, label, I]) => <a key={id} class={route === id || (id === 'products' && route === 'product') ? 'on' : ''} href={'#/' + id}><I size={22} />{label}{id === 'pos' && cartN > 0 ? <span class="badge info" style="margin-left:auto">{cartN}</span> : null}</a>)}
        <div class="sp" />
        <a href="#/dashboard" onClick={(e) => { e.preventDefault(); logout(); }}><LogOut size={22} />Keluar</a>
      </aside>
      <main class="main">
        <div class="top"><div style="flex:1"><h1>{TITLE[route] || 'Beranda'}</h1>{route === 'dashboard' && <div class="sub">{s.settings.storeName}</div>}</div></div>
        {route === 'product' ? <ProductPage id={arg} key={arg} /> : <Page />}
      </main>
      <nav class="tabs">
        {tab('dashboard', 'Beranda', House)}{tab('pos', 'Kasir', ShoppingCart)}
        <a class={'tab scan' + (route === 'scan' ? ' on' : '')} href="#/scan"><span class="fab"><ScanLine size={26} /></span></a>
        {tab('products', 'Barang', Package)}{tab('menu', 'Menu', Menu)}
      </nav>
      <Toasts /><ConfirmDialog />
    </div>
  );
}

function MenuPage() {
  const items = NAV.filter(([id]) => !['dashboard', 'pos', 'scan', 'products'].includes(id));
  return (
    <div class="list">
      {items.map(([id, label, I]) => <a key={id} class="tile" href={'#/' + id}><span class="ic"><I size={24} /></span>{label}</a>)}
      <a class="tile" href="#/menu" onClick={(e) => { e.preventDefault(); logout(); }}><span class="ic" style="background:var(--badL);color:var(--bad)"><LogOut size={24} /></span>Keluar</a>
    </div>
  );
}
