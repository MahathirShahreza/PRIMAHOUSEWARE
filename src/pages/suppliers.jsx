import { useState } from 'preact/hooks';
import { Plus, Truck, Phone, MessageCircle, Trash2 } from 'lucide-preact';
import { useStore, saveSupplier, deleteSupplier, prods, toast, ask } from '../store.js';
import { Modal, Field, Empty } from '../ui.jsx';

export const waUrl = (phone, text) => {
  let d = String(phone || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1);
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
};
export default function Suppliers() {
  const s = useStore();
  const [edit, setEdit] = useState(null);
  const list = s.suppliers.filter((x) => !x.deleted).sort((a, b) => a.name.localeCompare(b.name, 'id'));
  const save = async () => { if (!edit.name.trim()) return toast('Nama supplier wajib diisi', 'err'); await saveSupplier({ ...edit, name: edit.name.trim() }); setEdit(null); toast('Supplier tersimpan'); };
  const del = async () => { if (await ask('Hapus supplier?', `“${edit.name}” dihapus. Barangnya tetap ada tanpa supplier.`, 'Hapus', true)) { await deleteSupplier(edit.id); setEdit(null); } };
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  return (
    <div>
      <button class="btn pri block" style="margin-bottom:14px" onClick={() => setEdit({ name: '', phone: '', address: '', note: '' })}><Plus size={20} />Tambah supplier</button>
      {list.length === 0 ? <div class="card"><Empty icon={Truck} text="Belum ada supplier. Catat dari mana barang diambil." /></div> : <div class="list">
        {list.map((x) => { const n = prods().filter((p) => p.supplierId === x.id).length; return (
          <div key={x.id} class="item" onClick={() => setEdit({ ...x })}>
            <div class="thumb"><Truck size={24} /></div>
            <div class="grow"><div class="nm">{x.name}</div><div class="meta">{[x.phone, x.address].filter(Boolean).join(' • ') || 'Belum ada kontak'}</div><div class="meta">{n} barang</div></div>
            {x.phone && <a class="btn icon soft" href={waUrl(x.phone, `Halo ${x.name}`)} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} aria-label="WhatsApp"><MessageCircle size={20} /></a>}
          </div>); })}
      </div>}
      {edit && (
        <Modal title={edit.id ? 'Ubah supplier' : 'Supplier baru'} onClose={() => setEdit(null)}>
          <Field label="Nama supplier / toko *"><input class="in" value={edit.name} onInput={set('name')} /></Field>
          <Field label="No. telepon / WhatsApp"><input class="in" inputMode="tel" value={edit.phone || ''} onInput={set('phone')} placeholder="0812…" /></Field>
          <Field label="Alamat / asal barang"><input class="in" value={edit.address || ''} onInput={set('address')} /></Field>
          <Field label="Catatan"><textarea class="in" value={edit.note || ''} onInput={set('note')} /></Field>
          <button class="btn pri block" onClick={save}>Simpan</button>
          {edit.id && <button class="btn danger block" style="margin-top:10px" onClick={del}><Trash2 size={20} />Hapus supplier</button>}
        </Modal>
      )}
    </div>
  );
}
