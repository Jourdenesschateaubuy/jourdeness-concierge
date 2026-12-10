"use client";
import V4BundleCard, { V4BundleImage } from "../../../components/V4BundleCard";
import { useState } from "react";
import luxury from "../../../styles/luxury-product.module.css";
import styles from "./v4-bundle-rule-workspace.module.css";

type Item = {productId: number; role: "fixed" | "option" | "buy" | "free"; quantity: number; name: string; image: string};
type Plan = {code: string; requiredQuantity: string; priceAmount: string; gifts: {name: string; quantity: string; unitLabel: string}[]};
type Props = {name: string; image: string; status: string; bundleType: "fixed_bundle" | "mix_match" | "buy_get"; unitLabel: string; priceAmount: string; buyQuantity: string; freeQuantity: string; allowSameProduct: boolean; plans: Plan[]; items: Item[]};
const money = (value: string) => Number.isInteger(Number(value)) && Number(value) > 0 ? `NT$${Number(value).toLocaleString("en-US")}` : "尚未設定優惠價";
export default function V4BundleRuleDraft(p: Props) {
  const [previewTab,setPreviewTab] = useState<"card" | "rule">("card");
  const mixed = p.bundleType === "mix_match";
  const fixed = p.bundleType === "fixed_bundle";
  const groups = mixed ? [{label:"可選商品", items:p.items}] : fixed ? [{label:"固定商品",items:p.items.filter(i=>i.role==="fixed")},{label:"贈品",items:p.items.filter(i=>i.role==="free")}] : [{label:"購買商品池",items:p.items.filter(i=>i.role==="buy")},{label:"贈送商品池",items:p.items.filter(i=>i.role==="free")}];
  const stale = p.items.some(i=> mixed ? i.role!=="option" : fixed ? !["fixed","free"].includes(i.role) : !["buy","free"].includes(i.role));
  const cardRows = mixed ? p.plans.map(plan => `任選 ${plan.requiredQuantity || "—"} ${p.unitLabel || "件"} ${money(plan.priceAmount)}`) : [fixed ? money(p.priceAmount) : `買 ${p.buyQuantity || "—"} 送 ${p.freeQuantity || "—"} ${money(p.priceAmount)}`];
  return <>
    <div className={styles.previewTabs} role="group" aria-label="預覽模式">
      <button type="button" aria-pressed={previewTab === "card"} onClick={()=>setPreviewTab("card")}>商品卡</button>
      <button type="button" aria-pressed={previewTab === "rule"} onClick={()=>setPreviewTab("rule")}>促銷規則</button>
    </div>
    {previewTab === "card" ? <div className={luxury.bundleDraftStage}>
      <p className={luxury.bundleDraftCaption}>商品卡草稿 · 雙欄示意（實際展示文字另行設定）</p>
      <div className={luxury.bundleDraftGrid}>
        <article className={`monthly-offer-card-v380 ${luxury.promo}`}>
          <V4BundleCard badge={fixed ? "固定組合" : mixed ? "任選組合" : "買送活動"} name={p.name || "組合商品名稱"} priceRows={cardRows}
            visual={<div className="monthly-offer-image-button-v381"><V4BundleImage src={p.image} name={p.name || "組合商品"} emptyText="尚未設定組合主圖" /></div>}
            action={<button type="button" aria-disabled="true" onClick={e=>e.preventDefault()}>查看組合</button>} />
        </article>
        <div className={luxury.bundleDraftNeighbor} aria-hidden="true"><div/>相鄰商品位置</div>
      </div>
    </div> : <div className={styles.draft}>
    <div className={styles.cover}>{p.image ? <img src={p.image} alt={p.name || "組合主圖"} /> : <span>尚未設定組合主圖</span>}</div>
    <div className={styles.content}>
      <small>{fixed ? "固定組合" : mixed ? "任選組合" : "買送活動"} · {p.status === "active" ? "上架中" : p.status === "coming_soon" ? "新品預告" : p.status === "sold_out" ? "補貨中" : "下架"}</small>
      <h2>{p.name || "尚未輸入組合名稱"}</h2>
      {mixed ? <><p>{p.allowSameProduct ? "可同款重複選擇" : "每款限選一件"}</p>{p.plans.map((plan,index)=><section key={index} className={styles.plan}><strong>任選 {plan.requiredQuantity || "—"} {p.unitLabel || "件"}</strong><b>{money(plan.priceAmount)}</b>{plan.gifts.map((gift,j)=><small key={j}>贈品：{gift.name || "未命名贈品"} × {gift.quantity || "—"} {gift.unitLabel}</small>)}</section>)}</> : <section className={styles.plan}>{!fixed && <strong>買 {p.buyQuantity || "—"} 送 {p.freeQuantity || "—"}</strong>}<b>{money(p.priceAmount)}</b></section>}
      {groups.map(g=><section key={g.label} className={styles.group}><h3>{g.label}</h3>{g.items.length ? g.items.map((item,index)=><div className={styles.item} key={`${item.productId}-${item.role}-${index}`}>{item.image ? <img src={item.image} alt="" /> : <span className={styles.thumb}/>}<span>{item.name}{fixed ? ` × ${item.quantity}` : ""}</span></div>) : <small>尚未選擇商品</small>}</section>)}
      {stale && <p className={styles.warning}>切換優惠類型後仍有先前選擇的商品，請在儲存前核對商品角色。</p>}
      <p className={styles.note}>促銷規則草稿・非完整商城・不執行交易</p>
    </div>
    </div>}
  </>;
}
