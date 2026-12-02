import { isNative } from './platform.js';
const ID = 8001;

function texts(low) {
  if (!low.length) return { title: 'Stok PRIMA HOUSEWARE aman', body: 'Tidak ada barang yang menipis hari ini.', big: '' };
  const first = low.slice(0, 6).map((x) => `${x.name} (${x.stock})`).join(', ');
  return {
    title: `${low.length} barang perlu dibeli`,
    body: first + (low.length > 6 ? ' dan lainnya' : ''),
    big: low.slice(0, 20).map((x) => `• ${x.name}: sisa ${x.stock} ${x.unit} (min ${x.min})`).join('\n') + (low.length > 20 ? '\n…' : ''),
  };
}

// Di aplikasi HP: jadwalkan notifikasi harian jam yang dipilih (default 08:00).
// Isi notifikasi diperbarui setiap data berubah / aplikasi dibuka.
export async function scheduleLowStock(low, dev) {
  if (!isNative()) return;
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    if (!dev.notifyOn) return;
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    if (p.display !== 'granted') return;
    const t = texts(low);
    await LocalNotifications.schedule({ notifications: [{
      id: ID, title: t.title, body: t.body, largeBody: t.big || t.body, summaryText: 'Daftar stok menipis',
      schedule: { on: { hour: Number(dev.notifyHour) || 8, minute: Number(dev.notifyMin) || 0 }, allowWhileIdle: true },
    }] });
  } catch (e) { console.warn('notif', e); }
}

export async function testNotification(low) {
  const t = texts(low);
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    let p = await LocalNotifications.checkPermissions();
    if (p.display !== 'granted') p = await LocalNotifications.requestPermissions();
    if (p.display !== 'granted') throw new Error('Izin notifikasi ditolak');
    await LocalNotifications.schedule({ notifications: [{ id: ID + 1, title: t.title, body: t.body, largeBody: t.big || t.body, schedule: { at: new Date(Date.now() + 2000) } }] });
  } else if ('Notification' in window) {
    const r = await Notification.requestPermission();
    if (r !== 'granted') throw new Error('Izin notifikasi ditolak');
    new Notification(t.title, { body: t.body });
  } else throw new Error('Browser tidak mendukung notifikasi');
}

// Di web: pengingat hanya berjalan selama halaman terbuka.
let webTimer;
export function startWebReminder(getLow, getDev) {
  if (isNative() || webTimer || !('Notification' in window)) return;
  webTimer = setInterval(() => {
    const d = getDev(); const n = new Date();
    if (!d.notifyOn || Notification.permission !== 'granted') return;
    if (n.getHours() !== Number(d.notifyHour) || n.getMinutes() !== Number(d.notifyMin)) return;
    const key = 'pp_lastnotif'; const today = n.toDateString();
    if (localStorage.getItem(key) === today) return;
    localStorage.setItem(key, today);
    const t = texts(getLow()); new Notification(t.title, { body: t.body });
  }, 30000);
}
