// Gabung data lokal & remote: record dengan updatedAt lebih baru menang. Log stok bersifat tetap (union by id).
export function mergeList(local, remote) {
  const map = new Map(local.map((x) => [x.id, x]));
  const changed = [];
  for (const r of remote || []) {
    const c = map.get(r.id);
    if (!c || (r.updatedAt || 0) > (c.updatedAt || 0)) { map.set(r.id, r); changed.push(r); }
  }
  return { list: [...map.values()], changed };
}
export function unionLogs(local, remote) {
  const ids = new Set(local.map((l) => l.id));
  const added = (remote || []).filter((l) => !ids.has(l.id));
  return { list: local.concat(added), added };
}
export function stockMap(logs) {
  const m = new Map();
  for (const l of logs) m.set(l.productId, (m.get(l.productId) || 0) + l.delta);
  return m;
}
