import type { MouseEventHandler, ReactNode } from "react";
import luxury from "../styles/luxury-product.module.css";

export function renderV4CardPrice(value: string) {
  const match = value.match(/^(.*?)(\$\s*[\d,]+(?:\.\d+)?)(.*)$/);
  if (!match) return value;
  return <>{match[1] && <span className={luxury.priceLabel}>{match[1]}</span>}<span className={luxury.priceAmount}>{match[2]}</span>{match[3] && <span className={luxury.priceLabel}>{match[3]}</span>}</>;
}

type Props = {
  subtitle?: string; name: string; visual: ReactNode; price: string; originalPrice?: string;
  featured?: boolean; comingSoon?: boolean; soldOut?: boolean;
  unavailable?: boolean; inquiry?: boolean; sevenSequence?: boolean;
  displayOnly?: boolean; preview?: boolean; inactive?: boolean; onAdd?: MouseEventHandler<HTMLButtonElement>;
};

export default function V4ProductCard({subtitle, name, visual, price, originalPrice, featured, comingSoon, soldOut, unavailable, inquiry, sevenSequence, displayOnly = false, preview, inactive, onAdd}: Props) {
  return <>
    {visual}
    <div className={featured ? "featured-info product-info" : "product-info"}>
      <div className="product-card-title-zone-v365">
        {(comingSoon || soldOut || (inquiry && !unavailable && !displayOnly) || inactive) && <div className="compact-card-status-v350">
          {comingSoon && <span>新品預告</span>}
          {soldOut && <span>補貨中</span>}
          {inquiry && !unavailable && !displayOnly && <span>價格洽詢</span>}
          {inactive && <span>下架</span>}
        </div>}
        {sevenSequence && <span className="seven-sequence-badge-v354">七序精油</span>}
        <div className={`product-card-title-slot-v364${subtitle?.trim() ? " " + luxury.withSubtitle : ""}`}>
          <h3>{name}</h3>
          {subtitle?.trim() && <span className={luxury.spaSubtitle}>{subtitle.trim()}</span>}
        </div>
      </div>
      <div className="price-block commerce-price-block shelf-price-block-v271 compact-price-block-v350">
        {!displayOnly && originalPrice && <p className="original-price">{originalPrice}</p>}
        {displayOnly ? <p style={{color:"var(--luxury-gold-dark)",fontSize:13,fontWeight:600}}>SPA COLLECTION</p> : <p className={`price ${inquiry ? "inquiry" : ""}`}>{renderV4CardPrice(price)}</p>}
      </div>
      <div className="product-card-actions-v358">
        <button type="button" className="add-cart-button compact-add-cart-v350 cart-card-button-v358"
          onClick={preview ? (event) => { event.preventDefault(); event.stopPropagation(); } : onAdd}
          disabled={unavailable && !displayOnly} aria-disabled={preview || (unavailable && !displayOnly) || undefined}
          aria-label={displayOnly ? (preview ? "LINE 詢問產品（預覽）" : `LINE 詢問產品－${name}`) : preview ? "商品卡預覽，不會加入購物車" : unavailable ? `${name}目前無法加入購物車` : `將 ${name} 加入購物車`}>
          {!unavailable && !displayOnly && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l1.8 10.1a2 2 0 0 0 2 1.7h7.7a2 2 0 0 0 1.9-1.4L21 7H7" /><circle cx="10" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></svg>}
          <span>{displayOnly ? "LINE 詢問產品" : inactive ? "下架" : comingSoon ? "新品預告" : soldOut ? "補貨中" : "加入"}</span>
        </button>
      </div>
    </div>
  </>;
}
