import type { ReactNode } from "react";

export function V4BundleImage({src, name, lazy = false, emptyText = "商品圖片待補"}: {src: string; name: string; lazy?: boolean; emptyText?: string}) {
  return <div className="monthly-offer-image-v381">
    {src ? <img src={src} alt={name} loading={lazy ? "lazy" : undefined} onError={event => { event.currentTarget.style.display = "none"; }} /> : <span>{emptyText}</span>}
  </div>;
}

type Props = { badge: ReactNode; name: ReactNode; description?: ReactNode; originalPrice?: ReactNode; priceRows: readonly ReactNode[]; visual: ReactNode; action: ReactNode };
export default function V4BundleCard({badge, name, description, originalPrice, priceRows, visual, action}: Props) {
  return <>
    {visual}
    <div className="monthly-offer-content-v381">
      <span className="monthly-offer-badge-v380">{badge}</span>
      <h3>{name}</h3>
      <p>{description}</p>
      {originalPrice && <p style={{textDecoration:"line-through"}}>{originalPrice}</p>}
      <strong className="monthly-offer-price-list-v386">{priceRows.map((part,index)=><span key={index}>{part}</span>)}</strong>
      {action}
    </div>
  </>;
}
