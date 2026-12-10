"use client";
import styles from "./v4-bundle-price-review.module.css";
import { splitBundlePriceRows } from "../../../components/v4-bundle-price";
export type PricePlan = {code: string; label?: string | null; requiredQuantity?: number | null; buyQuantity?: number | null; freeQuantity?: number | null; priceAmount?: number | null};
type Props = {bundleType: "fixed_bundle" | "mix_match" | "buy_get"; unitLabel: string; plans: PricePlan[]; value: string; onChange: (value:string)=>void};
const positive = (v:unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const normalize = (value:string) => value.normalize("NFKC").replace(/\s+/g, "").replace(/NT\$/gi,"$").replace(/,/g, "");
export default function V4BundlePriceReview({bundleType,unitLabel,plans,value,onChange}:Props) {
  const expected = plans.map((plan,index) => {
    const validQuantity = bundleType === "fixed_bundle" || (bundleType === "mix_match" ? positive(plan.requiredQuantity) : positive(plan.buyQuantity) && positive(plan.freeQuantity));
    const label = bundleType === "fixed_bundle" ? "組合價" : bundleType === "mix_match" ? `任選 ${plan.requiredQuantity ?? "—"} ${unitLabel || "件"}` : `買 ${plan.buyQuantity ?? "—"} 送 ${plan.freeQuantity ?? "—"}`;
    const valid = validQuantity && positive(plan.priceAmount);
    const row = valid ? `${label} $${Number(plan.priceAmount).toLocaleString("en-US")}` : "";
    return {key:`${plan.code}-${index}`,label,valid,row};
  });
  const rows = splitBundlePriceRows(value);
  const normalized = rows.map(normalize);
  const known = expected.filter(p=>p.valid).map(p=>normalize(p.row));
  const extra = rows.filter((_,index)=>!known.includes(normalized[index]));
  const canGenerate = expected.length > 0 && expected.every(p=>p.valid);
  return <section aria-label="促銷方案價格核對" style={{display:"grid",gap:10,padding:14,border:"1px solid var(--luxury-border)",borderRadius:12,background:"var(--luxury-bg)",color:"var(--luxury-primary)"}}>
    <strong>實際方案價格核對</strong>
    {!expected.length && <small>尚未設定促銷方案。</small>}
    {expected.map(plan=><div key={plan.key} style={{display:"flex",flexWrap:"wrap",justifyContent:"space-between",gap:8,fontSize:13}}><span>{plan.valid ? plan.row : `${plan.label}：方案資料不完整`}</span><span style={{color:plan.valid && normalized.includes(normalize(plan.row)) ? "#28633a" : "#943B43"}}>{plan.valid && normalized.includes(normalize(plan.row)) ? "找到相符文字" : "需人工核對"}</span></div>)}
    {extra.length > 0 && <small style={{color:"#943B43"}}>其他自訂文字（請人工核對）：{extra.join("｜")}</small>}
    <button className={styles.generate} type="button" disabled={!canGenerate} onClick={()=>onChange(expected.map(p=>p.row).join("｜"))}>依實際方案產生價格文字</button>
    <small>僅核對標準格式；自訂行銷文案可能需要人工確認。按鈕會取代價格文字草稿，儲存後才生效，不改變實際交易價格。</small>
  </section>;
}
