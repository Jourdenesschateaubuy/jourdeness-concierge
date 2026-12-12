import type { PoolClient } from "@neondatabase/serverless";
import type { OrderItemInput } from "./order-repository";
import { OrderValidationError, requireOrderId, requireOrderQuantity, readOrderPrice, confirmOrderPrice } from "./order-validation";

type Offer = { id: number | string; name: string; status: string; bundle_type: string; allow_same_product: boolean };
type Plan = { id: number | string; bundle_offer_id: number | string; label: string; price_amount: number | string; required_quantity: number | null; buy_quantity: number | null; free_quantity: number | null };
type Member = { product_id: number; bundle_offer_id: number | string; role: string; quantity: number };
type Gift = { bundle_offer_plan_id: number | string; product_id: number | null; name: string; quantity: number; unit_label: string };
type Product = { id: number; name: string; image: string; status: string; sales_mode: string };
type Selection = { productId: number; role: string; quantity: number; name: string; image?: string };
const invalid = (): never => { throw new OrderValidationError("INVALID_ORDER", "組合優惠內容無效，請重新選擇。"); };
const unavailable = (): never => { throw new OrderValidationError("UNAVAILABLE", "組合優惠目前無法購買，請重新確認購物車。"); };
function record(v: unknown): Record<string, unknown> { if (!v || typeof v !== "object" || Array.isArray(v)) return invalid(); return v as Record<string, unknown>; }
function array(v: unknown): unknown[] { if (!Array.isArray(v) || v.length > 99) return invalid(); return v; }
function signature(s: { productId: number; role: string; quantity: number }) { return JSON.stringify([s.productId,s.role,s.quantity]); }
function same(a: string[], b: string[]) { return a.length === b.length && a.slice().sort().every((x,i) => x === b.slice().sort()[i]); }

// Use inside the same transaction as retail validation and order insertion.
// Offer rows are locked before their children; existing offer editors update the parent first.
export async function validateBundleOrderItems(client: PoolClient, items: readonly OrderItemInput[]): Promise<OrderItemInput[]> {
  if (!items.length) return [];
  if (items.length > 99) return invalid();
  const ids = [...new Set(items.map(item => {
    if (!item || item.itemType !== "bundle" || item.productId != null) return invalid();
    requireOrderQuantity(item.quantity);
    requireOrderId(record(item.detail).bundlePlanId);
    return requireOrderId(item.bundleOfferId);
  }))].sort((a,b)=>a-b);
  const offers = (await client.query<Offer>(`SELECT id,name,status,bundle_type,allow_same_product FROM bundle_offers WHERE id=ANY($1::bigint[]) ORDER BY id FOR SHARE`,[ids])).rows;
  if (offers.length !== ids.length || offers.some(o=>o.status!=="active")) return unavailable();
  const members = (await client.query<Member>(`SELECT bundle_offer_id,product_id,role,quantity FROM bundle_offer_items WHERE bundle_offer_id=ANY($1::bigint[]) ORDER BY bundle_offer_id,sort_order,id FOR SHARE`,[ids])).rows;
  const plans = (await client.query<Plan>(`SELECT id,bundle_offer_id,label,price_amount,required_quantity,buy_quantity,free_quantity FROM bundle_offer_plans WHERE bundle_offer_id=ANY($1::bigint[]) ORDER BY bundle_offer_id,id FOR SHARE`,[ids])).rows;
  const gifts = (await client.query<Gift>(`SELECT bundle_offer_plan_id,product_id,name,quantity,unit_label FROM bundle_offer_plan_gifts WHERE bundle_offer_plan_id=ANY($1::bigint[]) ORDER BY bundle_offer_plan_id,sort_order,id FOR SHARE`,[plans.map(p=>p.id)])).rows;
  const productIds = [...new Set([...members.map(m=>Number(m.product_id)), ...gifts.flatMap(g=>g.product_id==null?[]:[Number(g.product_id)])])].sort((a,b)=>a-b);
  const products = (await client.query<Product>(`SELECT id,name,image,status,sales_mode FROM products WHERE id=ANY($1::int[]) ORDER BY id FOR SHARE`,[productIds])).rows;
  const byProduct = new Map(products.map(p=>[Number(p.id),p]));
  const eligible = (id:number) => { const p=byProduct.get(id); if (!p || p.sales_mode!=="retail" || !["active","inactive"].includes(p.status)) return unavailable(); return p; };
  const seen = new Set<string>();
  return items.map(item=>{
    const id=requireOrderId(item.bundleOfferId), detail=record(item.detail), planId=requireOrderId(detail.bundlePlanId);
    const offer=offers.find(o=>Number(o.id)===id);
    const plan=plans.find(p=>Number(p.id)===planId && Number(p.bundle_offer_id)===id);
    if (!offer || !plan) return unavailable();
    const pool=members.filter(m=>Number(m.bundle_offer_id)===id);
    if (!pool.length) return unavailable();
    // Match the public policy: all linked members and plan gifts must be retail.
    for (const m of pool) { if (byProduct.get(Number(m.product_id))?.sales_mode!=="retail") return unavailable(); }
    for (const g of gifts.filter(g=>plans.some(p=>Number(p.bundle_offer_id)===id && Number(p.id)===Number(g.bundle_offer_plan_id)))) { if (g.product_id!=null && byProduct.get(Number(g.product_id))?.sales_mode!=="retail") return unavailable(); }
    const actual=array(detail.selections).map(v=>{ const s=record(v); if (typeof s.role!=="string") return invalid(); return {productId:requireOrderId(s.productId),role:s.role,quantity:requireOrderQuantity(s.quantity)}; });
    const make=(m:Member,quantity:number):Selection=>{ const productId=Number(m.product_id), p=eligible(productId); return {productId,role:m.role,quantity:requireOrderQuantity(quantity),name:p.name,image:p.image||undefined}; };
    let selections:Selection[];
    if (offer.bundle_type==="fixed_bundle") {
      if (!pool.some(m=>m.role==="fixed") || pool.some(m=>!["fixed","free"].includes(m.role))) return unavailable();
      selections=pool.map(m=>make(m,m.quantity));
      if (plan.required_quantity!=null && selections.filter(s=>s.role==="fixed").reduce((n,s)=>n+s.quantity,0)!==plan.required_quantity) return unavailable();
    } else if (offer.bundle_type==="mix_match") {
      if (pool.some(m=>m.role!=="option")) return unavailable();
      for (const m of pool) eligible(Number(m.product_id));
      const required=requireOrderQuantity(plan.required_quantity);
      if (!actual.length || new Set(actual.map(s=>s.productId)).size!==actual.length || actual.reduce((n,s)=>n+s.quantity,0)!==required) return invalid();
      selections=actual.map(s=>{ const m=pool.find(m=>Number(m.product_id)===s.productId); if (!m || s.role!=="option" || (!offer.allow_same_product && s.quantity!==1)) return invalid(); return make(m,s.quantity); }).sort((a,b)=>a.productId-b.productId);
    } else if (offer.bundle_type==="buy_get") {
      const buy=pool.filter(m=>m.role==="buy"), free=pool.filter(m=>m.role==="free");
      if (pool.length!==2 || buy.length!==1 || free.length!==1) return unavailable();
      selections=[make(buy[0],plan.buy_quantity??buy[0].quantity),make(free[0],plan.free_quantity??free[0].quantity)];
    } else return unavailable();
    if (!same(actual.map(signature),selections.map(signature))) return invalid();
    const expectedGifts=gifts.filter(g=>Number(g.bundle_offer_plan_id)===planId).map(g=>{
      const productId=g.product_id==null?undefined:Number(g.product_id);
      if (productId!==undefined) eligible(productId);
      if (!g.name.trim() || !g.unit_label.trim()) return unavailable();
      return {productId,name:g.name.trim(),quantity:requireOrderQuantity(g.quantity),unitLabel:g.unit_label.trim()};
    });
    const giftSignature=(g:Record<string,unknown>)=>JSON.stringify([g.productId??null,g.name,g.quantity,g.unitLabel]);
    const submittedGifts=array(detail.gifts??[]).map(v=>giftSignature(record(v)));
    if (!same(submittedGifts,expectedGifts.map(giftSignature))) return invalid();
    const key=JSON.stringify([id,planId,selections.map(signature).sort()]);
    if (seen.has(key)) return invalid();
    seen.add(key);
    const unitPrice=readOrderPrice(plan.price_amount); confirmOrderPrice(item.unitPrice,unitPrice);
    return {itemType:"bundle",bundleOfferId:id,name:offer.name,quantity:requireOrderQuantity(item.quantity),unitPrice,detail:{bundlePlanId:planId,bundlePlanLabel:plan.label,selections,gifts:expectedGifts}};
  });
}
