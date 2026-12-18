"use client";
import { useState } from "react";
import { spaPublicText, hasSpaPriceCopy } from "../../../../lib/spa-public-copy";
import V4ProductInfo, { type V4ProductInfoProps } from "../../../components/V4ProductInfo";
import luxury from "../../../styles/luxury-detail.module.css";
import styles from "./v4-detail-draft.module.css";

type Props = V4ProductInfoProps & {
  spaPrice?: string; name: string; image: string; gallery?: string[];
  originalPrice: string; price: string; priceNote: string; status: string;
};
export default function V4DetailDraft(props: Props) {
  if (props.displayOnly) {
    const text = (value: string | undefined) => spaPublicText(value) ?? "";
    props = {
      ...props,
      name: text(props.name) || "SPA 專業保養商品",
      spec: text(props.spec),
      expiry: text(props.expiry),
      expiryPrimary: text(props.expiryPrimary),
      intro: text(props.intro),
      usage: text(props.usage),
      category: text(props.category),
      expiring: false,
      features: props.features.filter(v => !hasSpaPriceCopy(v)),
      suitableFor: props.suitableFor.filter(v => !hasSpaPriceCopy(v)),
      expandedInfo: props.expandedInfo.filter(
        v => !hasSpaPriceCopy(v.title) && !hasSpaPriceCopy(v.content)
      ),
    };
  }
  const [index, setIndex] = useState(0);
  const images = Array.from(new Set([props.image, ...(props.gallery ?? [])].filter(Boolean)));
  const current = Math.min(index, Math.max(0, images.length - 1));
  const money = (value: string) => /^\d[\d,]*$/.test(value.trim()) ? `$${Number(value.replace(/,/g, "")).toLocaleString("en-US")}` : value;
  return <div className={`${styles.preview} detail-panel ${luxury.panel}`}>
    <header className={styles.header}>商品詳情草稿預覽</header>
    <div className={styles.image}>{images.length ? <img src={images[current]} alt={props.name || "商品圖片"} /> : <span>尚未設定商品圖片</span>}</div>
    {images.length > 1 && <div className={styles.galleryControls}>
      <button type="button" disabled={current===0} onClick={()=>setIndex(current-1)}>‹</button>
      <span>{current+1} / {images.length}</span>
      <button type="button" disabled={current===images.length-1} onClick={()=>setIndex(current+1)}>›</button>
    </div>}
    <div className="detail-content commerce-detail-content-v21">
      <div className="commerce-detail-title-v21"><h1>{props.name || "商品名稱"}</h1><p className="detail-description">{props.spec}</p></div>
      {!props.displayOnly || props.spaPrice ? <section className="detail-price-hero-v273">
        <div>{!props.displayOnly && props.originalPrice && <del className="original-price">原價 {money(props.originalPrice)}</del>}
        <strong className="price">{props.spaPrice || money(props.price) || "尚未設定售價"}</strong>
        {!props.displayOnly && <em>{props.priceNote}</em>}</div>
        <div className="detail-price-actions-v273"><button className="primary" type="button" disabled>{props.status === "active" ? "加入購物車（預覽）" : props.status === "sold_out" ? "補貨中" : props.status === "coming_soon" ? "新品預告" : "下架"}</button></div>
      </section> : <section className="detail-info-block" aria-label="SPA 商品展示"><p style={{color:"var(--luxury-gold-dark)",fontWeight:600}}>SPA COLLECTION</p><p>專業保養系列</p>
        <div className="detail-price-actions-v273"><button type="button" className="primary" disabled>LINE 詢問產品</button></div>
      </section>}
      <V4ProductInfo {...props} displayOnly={props.displayOnly && !props.spaPrice} features={props.features.filter(v=>v.trim())} suitableFor={props.suitableFor.filter(v=>v.trim())} expandedInfo={props.expandedInfo.filter(v=>v.title.trim() || v.content.trim())} />
    </div>
  </div>;
}