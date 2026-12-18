"use client";
import { normalizeMoneyAmount } from "../../../../lib/product-pricing";
import { spaMoney } from "../../../../lib/product-sales-mode";

export default function SpaPriceField({price, setPrice, visible, setVisible}: {
  price: string; setPrice: (s:string) => void; visible: boolean; setVisible: (v:boolean) => void;
}) {
  const amount = normalizeMoneyAmount(price);
  return <div style={{gridColumn:"1 / -1",display:"grid",gap:12}}>
    <label><span>價格（NT$，選填）</span>
      <input name="price" inputMode="numeric" placeholder="例如 3980" value={price}
        onChange={e => {
          const next = e.target.value;
          setPrice(next);
          if (!normalizeMoneyAmount(next)) setVisible(false);
        }}
        onInvalid={e => e.currentTarget.setCustomValidity("請填寫大於 0 的整數，或留空")}
        onInput={e => e.currentTarget.setCustomValidity("")}
        pattern="(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)" />
    </label>
    <label style={{display:"flex",alignItems:"center",gap:9,cursor:amount?"pointer":"default"}}>
      <input type="checkbox" role="switch" name="spaPricePublic" value="yes"
        style={{width:18,height:18,minHeight:0,accentColor:"#81263d"}}
        checked={!!amount && visible} disabled={!amount} onChange={e=>setVisible(e.target.checked)} />
      <span>公開價格並開放購買</span>
    </label>
    <small role="status">{price.trim() && !amount ? "價格請輸入 1 至 2,147,483,647 的整數，或留空。" :
      amount && visible ? "上架後顯示 " + spaMoney(amount) + "，可加入購物車。" :
      "前台隱藏價格，顯示「LINE 詢問產品」，不開放加入購物車。"}</small>
  </div>;
}
