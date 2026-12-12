export type SnapshotPart = { name: string; quantity: number; role?: string; unitLabel?: string };
export type SnapshotItem = { itemType: 'product' | 'bundle'; name: string; quantity: number; unitPrice: number; image?: string; planLabel?: string; selections: SnapshotPart[]; gifts: SnapshotPart[] };
export type OrderSnapshot = { orderNumber: string; orderTime: string; totalAmount: number; items: SnapshotItem[] };
const KEY = 'jourdeness_order_history_v1';
const LIMIT = 50;
function obj(v: unknown): Record<string, unknown> { if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Invalid snapshot'); return v as Record<string, unknown>; }
function text(v: unknown): string { if (typeof v !== 'string' || !v.trim()) throw new Error('Invalid snapshot text'); return v; }
function num(v: unknown): number { if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 1 || v > 2147483647) throw new Error('Invalid snapshot amount'); return v; }
function optional(v: unknown): string | undefined { return typeof v === 'string' && v.trim() ? v : undefined; }
function parts(v: unknown): SnapshotPart[] { if (v == null) return []; if (!Array.isArray(v)) throw new Error('Invalid snapshot parts'); return v.map(raw => { const p = obj(raw); return {name: text(p.name), quantity: num(p.quantity), role: optional(p.role), unitLabel: optional(p.unitLabel)}; }); }
function parse(raw: unknown): OrderSnapshot {
  const o = obj(raw); const orderNumber = text(o.orderNumber), orderTime = text(o.orderTime), totalAmount = num(o.totalAmount);
  if (!Number.isFinite(Date.parse(orderTime)) || !Array.isArray(o.items) || !o.items.length || o.items.length > 99) throw new Error('Invalid snapshot');
  const items: SnapshotItem[] = o.items.map(raw => { const i = obj(raw); if (i.itemType !== 'product' && i.itemType !== 'bundle') throw new Error('Invalid item type'); return {itemType: i.itemType, name: text(i.name), quantity: num(i.quantity), unitPrice: num(i.unitPrice), image: optional(i.image), planLabel: optional(i.planLabel), selections: parts(i.selections), gifts: parts(i.gifts)}; });
  if (items.reduce((n,i) => n + i.quantity*i.unitPrice, 0) !== totalAmount) throw new Error('Invalid snapshot total');
  return {orderNumber, orderTime, totalAmount, items};
}
export function makeOrderSnapshot(raw: unknown, expectedNumber: string, images: Record<string,string | undefined>): OrderSnapshot {
  const o = obj(raw);
  if (o.order_number !== expectedNumber || !Array.isArray(o.items)) throw new Error('Unexpected order receipt');
  return parse({orderNumber: o.order_number, orderTime: o.order_time, totalAmount: Number(o.total_amount), items: o.items.map(raw => { const i = obj(raw); const d = obj(i.detail ?? {}); return {itemType: i.itemType ?? 'product', name: i.name, quantity: i.quantity, unitPrice: i.unitPrice, image: images[`${i.itemType === 'bundle' ? 'bundle' : 'product'}:${i.itemType === 'bundle' ? i.bundleOfferId : i.productId}`], planLabel: d.bundlePlanLabel, selections: d.selections, gifts: d.gifts}; })});
}
export function readOrderHistory(): OrderSnapshot[] {
  try { const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (!Array.isArray(raw)) return []; const seen = new Set<string>(); return raw.flatMap(v => { try { const o = parse(v); if (seen.has(o.orderNumber)) return []; seen.add(o.orderNumber); return [o]; } catch { return []; } }).slice(0,LIMIT); } catch { return []; }
}
export function saveOrderSnapshot(snapshot: OrderSnapshot): boolean {
  try { const next = [snapshot, ...readOrderHistory().filter(o => o.orderNumber !== snapshot.orderNumber)].slice(0,LIMIT); localStorage.setItem(KEY,JSON.stringify(next)); return true; } catch { return false; }
}
export function clearOrderHistory(): boolean { try { localStorage.removeItem(KEY); return true; } catch { return false; } }
