"use client";
import { useEffect, useRef, useState } from "react";
import { readOrderHistory, clearOrderHistory, type OrderSnapshot } from "@/lib/order-snapshot";
import { ReceiptItems } from "./V4OrderSuccess";
import styles from "./V4Account.module.css";
type Customer = { customerName: string; lineId: string; phone: string; address: string };
type Props = { customer: Customer; onChange: (patch: Partial<Customer>) => void; latestSnapshot: OrderSnapshot | null; latestNumber: string; onClearLatest: () => void; onClose: () => void; initialOrderNumber?: string };
const money = (n: number) => `NT$${n.toLocaleString("zh-TW")}`;
export default function V4Account({customer,onChange,latestSnapshot,latestNumber,onClearLatest,onClose,initialOrderNumber}: Props) {
  const [history,setHistory] = useState<OrderSnapshot[]>(() => {
    if (!initialOrderNumber) return [];
    const stored = readOrderHistory();
    return (latestSnapshot ? [latestSnapshot,...stored.filter(o=>o.orderNumber!==latestSnapshot.orderNumber)] : stored).sort((a,b)=>Date.parse(b.orderTime)-Date.parse(a.orderTime)).slice(0,50);
  });
  const initialReceipt = initialOrderNumber ? history.find(o=>o.orderNumber===initialOrderNumber) ?? null : null;
  const [view,setView] = useState<"account"|"orders"|"profile"|"detail">(initialOrderNumber ? (initialReceipt ? "detail" : "orders") : "account");
  const [notice,setNotice] = useState("");
  const [selected,setSelected] = useState<OrderSnapshot | null>(initialReceipt);
  const [failedImages,setFailedImages] = useState<Record<string,boolean>>({});
  const dialog = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    function trap(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const nodes = dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href]');
      if (!nodes?.length) return;
      const first = nodes[0], last = nodes[nodes.length-1];
      if (e.shiftKey && (document.activeElement === first || !Array.from(nodes).includes(document.activeElement as HTMLElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !Array.from(nodes).includes(document.activeElement as HTMLElement))) { e.preventDefault(); first.focus(); }
    }
    window.addEventListener("keydown",trap);
    return () => { window.removeEventListener("keydown",trap); if(previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  useEffect(() => { heading.current?.focus(); if(dialog.current) dialog.current.scrollTop=0; }, [view]);
  function openOrders() {
    const stored = readOrderHistory();
    setHistory((latestSnapshot ? [latestSnapshot,...stored.filter(o=>o.orderNumber!==latestSnapshot.orderNumber)] : stored).sort((a,b)=>Date.parse(b.orderTime)-Date.parse(a.orderTime)).slice(0,50));
    setSelected(null); setNotice(""); setView("orders");
  }
  function clear() {
    if (!window.confirm("確定清除此裝置的訂單紀錄？這不會取消已建立的訂單。")) return;
    if (!clearOrderHistory()) { setNotice("無法清除紀錄，請檢查瀏覽器設定。"); return; }
    onClearLatest(); setHistory([]); setSelected(null); setNotice("此裝置的訂單明細已清除。");
  }
  const fields = [{key:"customerName",label:"姓名",autoComplete:"name"},{key:"lineId",label:"LINE ID（選填）",autoComplete:"off"},{key:"phone",label:"電話",autoComplete:"tel"},{key:"address",label:"宅配地址",autoComplete:"street-address"}] as const;
  return <div className={styles.backdrop} onMouseDown={e=>{if(e.target===e.currentTarget) onClose();}}>
    <section ref={dialog} className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="v4-account-title">
      <header className={styles.head}>
        {view!=="account" && <button type="button" className={styles.icon} aria-label={view==="detail"?"返回我的訂單":"返回我的帳戶"} onClick={()=>{setNotice("");setView(view==="detail"?"orders":"account");}}>‹</button>}
        <h2 id="v4-account-title" ref={heading} tabIndex={-1}>{view==="account"?"我的帳戶":view==="orders"?"我的訂單":view==="detail"?"訂單明細":"我的資料"}</h2>
        <button type="button" className={styles.icon} aria-label="關閉我的帳戶" onClick={onClose}>×</button>
      </header>
      <div className={styles.body}>
        {view==="account" && <>
          <button type="button" className={`${styles.menu} ${styles.primary}`} onClick={openOrders}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6m-6 4h6"/></svg><span><strong>我的訂單</strong><small>歷史訂購紀錄及商品明細</small></span><b aria-hidden="true">›</b></button>
          <button type="button" className={styles.menu} onClick={()=>setView("profile")}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg><span><strong>我的資料</strong><small>聯絡方式及宅配資訊</small></span><b aria-hidden="true">›</b></button>
          <p className={styles.note}>資料保存在目前裝置，無須註冊或登入。</p>
        </>}
        {view==="profile" && <>
          <div className={styles.fields}>{fields.map(f=><label key={f.key}>{f.label}<input value={customer[f.key]} autoComplete={f.autoComplete} type={f.key==="phone"?"tel":"text"} onChange={e=>onChange({[f.key]:e.target.value})} placeholder={`請輸入${f.label}`}/></label>)}</div>
          <p className={styles.note}>資料會保存在此裝置，下次購物可直接使用。</p>
          <button className={styles.done} type="button" onClick={()=>setView("account")}>完成</button>
        </>}
        {view==="orders" && <>
          <p className={styles.note}>此處為下單時的本機紀錄，並非即時付款或出貨狀態。最多保留最近 50 筆。</p>
          {!history.length && <p className={styles.empty}>此裝置尚無完整訂單紀錄。</p>}
          {latestNumber && !history.some(o=>o.orderNumber===latestNumber) && <div className={styles.order}><small>最近訂單編號（無本機明細）</small><strong>{latestNumber}</strong></div>}
          {history.map(o=><article className={styles.order} key={o.orderNumber}>
            <small>{new Date(o.orderTime).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false})}</small>
            <strong>{o.orderNumber}</strong>
            <div className={styles.preview}>
              <div className={styles.thumb}>{o.items[0]?.image && !failedImages[o.orderNumber] ? <img src={o.items[0].image} alt="" loading="lazy" onError={()=>setFailedImages(old=>({...old,[o.orderNumber]:true}))}/> : <span>商品</span>}</div>
              <div className={styles.previewText}><strong>{o.items[0]?.name}{o.items.length>1?` 等 ${o.items.length} 項`:""}</strong><small>共 {o.items.length} 項 · 購買 {o.items.reduce((n,i)=>n+(i.itemType==="product"?i.quantity:0),0)} 件單品 / {o.items.reduce((n,i)=>n+(i.itemType==="bundle"?i.quantity:0),0)} 組優惠</small></div>
            </div>
            <div className={styles.total}><span>商品小計</span><b>{money(o.totalAmount)}</b></div>
            <button type="button" className={styles.detail} onClick={()=>{setSelected(o);setNotice("");setView("detail");}}>查看完整訂單 ›</button>
          </article>)}
          {(history.length>0 || latestNumber) && <button type="button" className={styles.clear} onClick={clear}>清除此裝置的訂單紀錄</button>}
          {notice && <p role="status" className={styles.note}>{notice}</p>}
        </>}
        {view==="detail" && selected && <>
          <div className={styles.order}><small>{new Date(selected.orderTime).toLocaleString("zh-TW",{timeZone:"Asia/Taipei",hour12:false})}</small><div className={styles.number}><strong>{selected.orderNumber}</strong><button type="button" className={styles.copy} onClick={async()=>{try{await navigator.clipboard.writeText(selected.orderNumber);setNotice("已複製訂單編號");}catch{setNotice("請選取訂單編號手動複製。");}}}>複製</button></div></div>
          {notice && <p role="status" className={styles.note}>{notice}</p>}
          <ReceiptItems key={selected.orderNumber} snapshot={selected}/>
          <div className={styles.total}><strong>商品小計</strong><b>{money(selected.totalAmount)}</b></div>
          <p className={styles.note}>此為下單時的本機紀錄，非即時付款或出貨狀態。實際付款金額及運費以訂單確認為準。</p>
          <button type="button" className={styles.detail} onClick={()=>{setNotice("");setView("orders");}}>返回我的訂單</button>
        </>}
      </div>
    </section>
  </div>;
}
