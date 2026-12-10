"use client";
import { splitBundlePriceRows } from "../../../components/v4-bundle-price";
import V4BundleCard, { V4BundleImage } from "../../../components/V4BundleCard";
import { useState } from "react";
import V4BundleDetail from "../../../components/V4BundleDetail";
import luxury from "../../../styles/luxury-product.module.css";
import detail from "../../../styles/luxury-detail.module.css";
import styles from "./v4-bundle-display-workspace.module.css";

type Props = { tab: "card" | "detail"; id: number; name: string; image: string; gallery: string[]; subtitle: string; originalPrice: string; price: string; priceSummary: string; status: string; category: string; spec: string; expiry: string; intro: string; features: string[]; expandedInfo: {title:string;content:string}[]; suitableFor: string[]; usage: string };
export default function V4BundleDisplayDraft(p: Props) {
  const [index,setIndex] = useState(0);
  const images = Array.from(new Set([p.image,...p.gallery].filter(Boolean)));
  const current = Math.min(index, Math.max(0,images.length-1));
  const label = p.status === "inactive" ? "下架" : p.status === "sold_out" ? "補貨中" : p.status === "coming_soon" ? "新品預告" : "";
  const price = p.price.trim() || p.priceSummary || "尚未設定價格";
  const rows = splitBundlePriceRows(price);
  const visual = (src:string) => src ? <img src={src} alt={p.name || "組合商品"} /> : <span className={styles.empty}>尚未設定組合主圖</span>;
  return p.tab === "card" ? <div className={styles.cardStage}>
    <p className={styles.caption}>組合商品卡草稿 · 雙欄示意</p>
    <div className={styles.grid}>
      <article className={`monthly-offer-card-v380 ${luxury.promo}`}>
        <V4BundleCard badge={`${p.category || "組合優惠"}${label ? ` · ${label}` : ""}`} name={p.name || "組合商品名稱"}
          description={p.subtitle} originalPrice={p.originalPrice} priceRows={rows}
          visual={<div className="monthly-offer-image-button-v381"><V4BundleImage src={p.image} name={p.name || "組合商品"} emptyText="尚未設定組合主圖" /></div>}
          action={<button type="button" aria-disabled="true" onClick={e=>e.preventDefault()}>查看組合</button>} />
      </article>
      <div className={styles.neighbor} aria-hidden="true"><div/>相鄰商品位置</div>
    </div>
    <p className={styles.caption}>實際方案：{p.priceSummary || "尚未設定"}。草稿不執行交易。</p>
  </div> : <div className={`${styles.detail} detail-panel ${detail.panel}`}>
    <p className={styles.caption}>組合商品詳情草稿 · 非完整商城</p>
    <div className={styles.image}>{visual(images[current] || "")}</div>
    {images.length>1 && <div className={styles.gallery}><button type="button" disabled={current===0} onClick={()=>setIndex(current-1)}>‹</button><span>{current+1} / {images.length}</span><button type="button" disabled={current===images.length-1} onClick={()=>setIndex(current+1)}>›</button></div>}
    <div className="detail-content commerce-detail-content-v21">
      <V4BundleDetail offer={{id:p.id,name:p.name || "組合商品名稱",series:p.category,cardSubtitle:p.subtitle,cardOriginalPriceText:p.originalPrice,cardPriceText:price,spec:p.spec,expiryNote:p.expiry,intro:p.intro,features:p.features.filter(v=>v.trim()),expandedInfo:p.expandedInfo.filter(v=>v.title.trim()||v.content.trim()),suitableFor:p.suitableFor.filter(v=>v.trim()),usage:p.usage}} action={<button type="button" className="primary" disabled>購買操作（預覽）</button>} />
      <p className={styles.caption}>實際方案：{p.priceSummary || "尚未設定"}</p>
    </div>
  </div>;
}
