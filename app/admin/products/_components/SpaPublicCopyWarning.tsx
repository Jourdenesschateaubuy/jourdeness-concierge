"use client";
import { useEffect, useRef, useState } from "react";
import type { ProductSalesMode } from "../../../../lib/product-sales-mode";
import { hasSpaPriceCopy } from "../../../../lib/spa-public-copy";

const PUBLIC_FIELDS: Record<string, string> = {
  name: "商品名稱", cardName: "商品卡名稱", cardSubtitle: "商品卡副標",
  category: "商品分類", storefrontCategory: "前台分類", series: "商品系列",
  description: "商品簡介", intro: "商品資訊頁介紹", spec: "規格／組合內容",
  expiryNote: "效期", features: "商品特色", suitableFor: "適合需求",
  usage: "使用方式", notice: "注意事項", expandedInfoTitle: "延伸資訊標題",
  expandedInfoContent: "延伸資訊內容",
};

export default function SpaPublicCopyWarning({mode, refreshKey}: {
  mode: ProductSalesMode; refreshKey?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form || mode !== "display_only") {
      setWarnings(previous => previous.length ? [] : previous);
      return;
    }
    let frame = 0;
    const scan = () => {
      const found = new Set<string>();
      for (const field of Array.from(form.elements)) {
        if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) continue;
        if (!Object.prototype.hasOwnProperty.call(PUBLIC_FIELDS, field.name)) continue;
        if (hasSpaPriceCopy(field.value)) found.add(PUBLIC_FIELDS[field.name]);
      }
      const next = Array.from(found);
      setWarnings(previous => previous.length === next.length && previous.every((v, i) => v === next[i]) ? previous : next);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(scan); };
    scan();
    form.addEventListener("input", schedule);
    form.addEventListener("change", schedule);
    const observer = new MutationObserver(schedule);
    observer.observe(form, {childList: true, subtree: true});
    return () => {
      cancelAnimationFrame(frame);
      form.removeEventListener("input", schedule);
      form.removeEventListener("change", schedule);
      observer.disconnect();
    };
  }, [mode, refreshKey]);
  return <div ref={root} hidden={mode !== "display_only"} style={{gridColumn:"1 / -1"}}>
    {mode === "display_only" && <section role="status" aria-live="polite" style={{padding:12,border:"1px solid var(--luxury-border)",borderRadius:12,background:"var(--luxury-bg)",color:"var(--luxury-primary)",fontSize:13,lineHeight:1.6}}>
      <strong>SPA 公開文案檢查</strong>
      {warnings.length ? <><p style={{color:"#943B43",margin:"6px 0"}}>以下欄位含疑似價格或促銷資訊，公開網站可能隱藏整個欄位：</p><ul style={{margin:"4px 0",paddingLeft:22}}>{warnings.map(label => <li key={label}>{label}</li>)}</ul></> : <p style={{margin:"6px 0"}}>目前表單欄位未偵測到疑似價格或促銷文字。</p>}
      <small>此檢查僅涵蓋目前表單內的公開文字欄位，不包含內部價格、未載入的欄位或圖片。請在發布前人工確認完整內容。</small>
    </section>}
  </div>;
}
