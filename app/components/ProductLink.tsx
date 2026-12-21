"use client";
import { useEffect, useRef, useState } from "react";

type Kind = "product" | "bundle";
const storefront = "https://jourdeness-concierge.jourdeness-dev.workers.dev/";

export function publicItemUrl(kind: Kind, id: number) {
  return storefront + "?" + kind + "=" + id;
}

export function readItemLink(url: URL) {
  const params = url.searchParams;
  const hash = /^#(product|bundle)-(.*)$/i.exec(url.hash);
  const kind: Kind | null = hash ? (hash[1].toLowerCase() === "product" ? "product" : "bundle")
    : params.has("product") ? "product" : params.has("bundle") ? "bundle" : null;
  if (!kind) return null;
  const value = hash ? hash[2] : params.get(kind) ?? "";
  const id = /^[1-9]\d{0,9}$/.test(value) ? Number(value) : 0;
  return {kind, id: id <= 2147483647 ? id : 0};
}

export default function ProductLink({kind, id}: {kind: Kind; id: number}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    const url = publicItemUrl(kind,id);
    try {
      await navigator.clipboard.writeText(url);
      clearTimeout(timer.current);
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("請複製商品連結", url);
    }
  }
  return <button type="button" title="複製正式網站商品連結" aria-live="polite"
    style={{display:"inline-flex", alignItems:"center", justifyContent:"center", gap:5, minHeight:36, padding:"6px 10px", borderRadius:9, fontSize:13, fontWeight:600, whiteSpace:"nowrap", cursor:"pointer", color:copied?"#286349":"#7d2638", background:copied?"#eff8f2":"#fffaf6", border:"1px solid #e6d6c9"}}
    onClick={event => { event.stopPropagation(); void copy(); }}>
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19"/>
    </svg>
    {copied ? "已複製" : "複製連結"}
  </button>;
}
