// Membuat seed SQL (skema + INSERT) dari data aplikasi. Kompatibel MySQL/MariaDB, PostgreSQL, SQLite.
const q = (v) => (v === null || v === undefined || v === '' ? 'NULL'
  : typeof v === 'number' ? String(Math.round(v))
  : typeof v === 'boolean' ? (v ? '1' : '0')
  : `'${String(v).replace(/'/g, "''")}'`);

export const SCHEMA = `CREATE TABLE IF NOT EXISTS suppliers (
  id VARCHAR(40) PRIMARY KEY, name VARCHAR(200) NOT NULL, phone VARCHAR(50), address TEXT, note TEXT, updated_at BIGINT);
CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(40) PRIMARY KEY, code VARCHAR(100), name VARCHAR(250) NOT NULL, category VARCHAR(100), type VARCHAR(100),
  color VARCHAR(60), supplier_id VARCHAR(40), unit VARCHAR(20), buy_price BIGINT, sell_price BIGINT, min_stock INT,
  stock INT, note TEXT, deleted SMALLINT DEFAULT 0, updated_at BIGINT);
CREATE TABLE IF NOT EXISTS sales (
  id VARCHAR(40) PRIMARY KEY, invoice_no VARCHAR(40), sold_at BIGINT, subtotal BIGINT, discount BIGINT, total BIGINT,
  paid BIGINT, change_amount BIGINT, method VARCHAR(30), cashier VARCHAR(60), note TEXT, voided SMALLINT DEFAULT 0);
CREATE TABLE IF NOT EXISTS sale_items (
  id VARCHAR(80) PRIMARY KEY, sale_id VARCHAR(40), product_id VARCHAR(40), name VARCHAR(250), code VARCHAR(100),
  qty INT, price BIGINT, cost BIGINT);
CREATE TABLE IF NOT EXISTS stock_logs (
  id VARCHAR(40) PRIMARY KEY, product_id VARCHAR(40), delta INT, reason VARCHAR(40), note TEXT, at BIGINT, by_user VARCHAR(60));
`;

export function buildSql({ products = [], suppliers = [], sales = [], logs = [], stock = new Map() }, withSchema = true) {
  const out = ['-- Seed PRIMA HOUSEWARE', `-- Dibuat: ${new Date().toISOString()}`, '-- Waktu disimpan sebagai epoch milidetik (BIGINT). Foto tidak disertakan.', ''];
  if (withSchema) out.push(SCHEMA);
  const ins = (table, cols, rows) => { for (const r of rows) out.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${r.map(q).join(', ')});`); out.push(''); };
  ins('suppliers', ['id', 'name', 'phone', 'address', 'note', 'updated_at'],
    suppliers.filter((s) => !s.deleted).map((s) => [s.id, s.name, s.phone, s.address, s.note, s.updatedAt]));
  ins('products', ['id', 'code', 'name', 'category', 'type', 'color', 'supplier_id', 'unit', 'buy_price', 'sell_price', 'min_stock', 'stock', 'note', 'deleted', 'updated_at'],
    products.map((p) => [p.id, p.code, p.name, p.category, p.type, p.color, p.supplierId, p.unit, p.buyPrice || 0, p.sellPrice || 0, p.minStock || 0, stock.get(p.id) || 0, p.note, !!p.deleted, p.updatedAt]));
  ins('sales', ['id', 'invoice_no', 'sold_at', 'subtotal', 'discount', 'total', 'paid', 'change_amount', 'method', 'cashier', 'note', 'voided'],
    sales.map((s) => [s.id, s.no, s.at, s.subtotal, s.discount || 0, s.total, s.paid, s.change || 0, s.method, s.cashier, s.note, !!s.voided]));
  ins('sale_items', ['id', 'sale_id', 'product_id', 'name', 'code', 'qty', 'price', 'cost'],
    sales.flatMap((s) => s.items.map((it, i) => [`${s.id}-${i + 1}`, s.id, it.productId, it.name, it.code, it.qty, it.price, it.cost || 0])));
  ins('stock_logs', ['id', 'product_id', 'delta', 'reason', 'note', 'at', 'by_user'],
    logs.map((l) => [l.id, l.productId, l.delta, l.reason, l.note, l.at, l.by]));
  return out.join('\n');
}
