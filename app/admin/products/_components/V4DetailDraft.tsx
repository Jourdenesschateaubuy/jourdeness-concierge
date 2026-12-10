"use client";
import { useState } from "react";
import V4ProductInfo, { type V4ProductInfoProps } from "../../../components/V4ProductInfo";
import luxury from "../../../styles/luxury-detail.module.css";
import styles from "./v4-detail-draft.module.css";

type Props = V4ProductInfoProps & {
  name: string; image: string; gallery?: string[];
  originalPrice: string; price: string; priceNote: string; status: string;
};
export default function V4DetailDraft(props: Props) {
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
      <section className="detail-price-hero-v273">
        <div>{props.originalPrice && <del className="original-price">原價 {money(props.originalPrice)}</del>}
        <strong className="price">{money(props.price) || "尚未設定售價"}</strong>
        <em>{props.priceNote}</em></div>
        <div className="detail-price-actions-v273"><button className="primary" type="button" disabled>{props.status === "active" ? "加入購物車（預覽）" : props.status === "sold_out" ? "補貨中" : props.status === "coming_soon" ? "新品預告" : "下架"}</button></div>
      </section>
      <V4ProductInfo {...props} features={props.features.filter(v=>v.trim())} suitableFor={props.suitableFor.filter(v=>v.trim())} expandedInfo={props.expandedInfo.filter(v=>v.title.trim() || v.content.trim())} />
    </div>
  </div>;
}