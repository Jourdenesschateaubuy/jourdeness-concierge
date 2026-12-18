"use client";
import V4ProductCard from "../../../components/V4ProductCard";
import { spaPublicText } from "../../../../lib/spa-public-copy";
import luxury from "../../../styles/luxury-product.module.css";

type Props = { subtitle?: string; spaPrice?: string; name: string; image: string; price: string; originalPrice?: string; status: string; displayOnly?: boolean };
export function formatDraftMoney(value: string) {
  const v = value.trim();
  return /^\d[\d,]*(?:\.\d+)?$/.test(v) ? `$${Number(v.replace(/,/g, "")).toLocaleString("en-US")}` : v;
}
export default function V4CardDraft({subtitle, spaPrice, name, image, price, originalPrice, status, displayOnly = false}: Props) {
  if (displayOnly) name = spaPublicText(name) || "SPA 專業保養商品";
  const inquiry = /待補|\?\?\?|洽詢/.test(price);
  return <div className={luxury.draftViewport}>
    <p className={luxury.draftCaption}>商品卡草稿預覽 · 雙欄示意</p>
    <div className={luxury.draftGrid}>
      <article className={`product-card commerce-product-card clickable-product-card-v246 shelf-card-v271 compact-commerce-card-v350 ${luxury.card}`}>
        <V4ProductCard subtitle={displayOnly ? spaPublicText(subtitle) : undefined} name={name || "商品名稱"} price={displayOnly ? spaPrice ?? "" : price || "尚未設定售價"} originalPrice={displayOnly ? undefined : originalPrice}
          comingSoon={status === "coming_soon"} soldOut={status === "sold_out"} inactive={status === "inactive"}
          unavailable={status !== "active"} inquiry={!displayOnly && inquiry} displayOnly={displayOnly && !spaPrice} preview
          visual={<div className="product-image">{image ? <img src={image} alt={name || "商品圖片"} /> : <div className={luxury.draftEmpty}>尚未設定商品圖片</div>}</div>} />
      </article>
      <div className={luxury.draftNeighbor} aria-hidden="true"><div /><span>相鄰商品位置</span></div>
    </div>
  </div>;
}
