"use client";
import { useState, useEffect, useRef } from "react";
import type { OrderSnapshot, SnapshotItem } from "@/lib/order-snapshot";
import styles from "./V4OrderSuccess.module.css";
const money = (n: number) => `NT$${n.toLocaleString("zh-TW")}`;
export function ReceiptItems({snapshot}: {snapshot: OrderSnapshot}) {
  return <div className={styles.items}>{snapshot.items.map((item, i) => <ReceiptItem key={i} item={item}/>)}</div>;
}
function ReceiptItem({item}: {item: SnapshotItem}) {
  const [failed, setFailed] = useState(false);
  return <article className={styles.item}>
    <div className={styles.thumb}>{item.image && !failed ? <img src={item.image} alt="" onError={() => setFailed(true)}/> : <span>商品</span>}</div>
    <div className={styles.copy}><strong>{item.name}</strong><small>{money(item.unitPrice)} × {item.quantity}{item.itemType === "bundle" ? " 組" : " 件"}</small>
      {item.planLabel && <small>{item.planLabel}</small>}
      {item.selections.length > 0 && <div className={styles.parts}><b>組合內容（總數）</b>{item.selections.map((p,i) => <div key={i}>{p.name} × {p.quantity * item.quantity}</div>)}</div>}
      {item.gifts.length > 0 && <div className={styles.parts}><b>贈品（總數）</b>{item.gifts.map((p,i) => <div key={i}>{p.name} × {p.quantity * item.quantity} {p.unitLabel || ""}</div>)}</div>}
    </div><strong className={styles.amount}>{money(item.unitPrice * item.quantity)}</strong>
  </article>;
}
type Props = { snapshot: OrderSnapshot | null; saved: boolean; orderNumber: string; lineUrl: string; onClose: () => void; onOpenOrders: () => void; onLineClick: () => void; lineMessage: string };
export default function V4OrderSuccess({snapshot,saved,orderNumber,lineUrl,onClose,onOpenOrders,onLineClick,lineMessage}: Props) {
  const [expanded,setExpanded] = useState(false);
  const [copyMessage,setCopyMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { const node = dialog.current; if (!node) return; node.showModal(); return () => { if (node.open) node.close(); }; }, []);
  const receipt = snapshot?.orderNumber === orderNumber ? snapshot : null;
  async function copy() { try { await navigator.clipboard.writeText(orderNumber); setCopyMessage("已複製訂單編號"); } catch { setCopyMessage("請長按或選取訂單編號手動複製。"); } }
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="v4-receipt-title" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className={styles.head}><button type="button" className={styles.close} aria-label="關閉訂單明細" onClick={onClose}>×</button><span className={styles.check} aria-hidden="true">✓</span><h2 id="v4-receipt-title">訂單已建立</h2><p>尚待 LINE 小幫手確認，尚未付款確認</p></div>
    <div className={styles.number}><small>訂單編號</small><div><strong>{orderNumber}</strong><button type="button" onClick={copy}>複製</button></div>{copyMessage && <small role="status">{copyMessage}</small>}{receipt && <small>{new Date(receipt.orderTime).toLocaleString("zh-TW", {timeZone:"Asia/Taipei"})}</small>}</div>
    {receipt ? <><div className={styles.heading}><strong>訂購明細</strong><small>共 {receipt.items.length} 項</small></div><ReceiptItems snapshot={expanded ? receipt : {...receipt,items:receipt.items.slice(0,2)}}/>
      {receipt.items.length > 2 && <button type="button" className={styles.secondary} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded ? "收合商品明細" : `查看完整訂單（共 ${receipt.items.length} 項）`}</button>}
      <div className={styles.total}><strong>商品小計</strong><b>{money(receipt.totalAmount)}</b></div><small>實際付款金額及運費由小幫手確認。</small><p className={styles.note}>{saved ? "訂購紀錄已保存於此裝置。" : "此裝置未能保存紀錄，請先截圖留存。"}</p></> : <p className={styles.note}>訂單已建立，但目前無法顯示商品明細。請保留訂單編號，勿重複下單。</p>}
    <p className={styles.note}>請前往 LINE 確認庫存、效期、金額及付款資訊。</p>
    <a className={styles.line} href={lineUrl} target="_blank" rel="noopener noreferrer" onClick={onLineClick}>前往 LINE 確認訂單</a>
    {lineMessage && <p className={styles.note} role="status">{lineMessage}</p>}
    <button type="button" className={styles.secondary} onClick={onOpenOrders}>前往我的訂單</button>
    <button type="button" className={styles.secondary} onClick={onClose}>繼續逛商品</button>
  </dialog>;
}
