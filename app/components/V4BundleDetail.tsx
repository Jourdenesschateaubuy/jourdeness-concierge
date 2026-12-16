import type { ReactNode } from "react";
import { splitBundlePriceRows } from "./v4-bundle-price";

type Offer = {
  id: number;
  name: string;
  series?: string | null;
  cardSubtitle?: string | null;
  cardOriginalPriceText?: string | null;
  cardPriceText?: string | null;
  spec?: string | null;
  expiryNote?: string | null;
  intro?: string | null;
  features?: readonly string[] | null;
  expandedInfo?: readonly { title: string; content: string }[] | null;
  suitableFor?: readonly string[] | null;
  usage?: string | null;
};

export default function V4BundleDetail({offer, action, preview = false}: {offer: Offer; action: ReactNode; preview?: boolean}) {
  return <>
    <div className="detail-title-row commerce-detail-title-v21">
      <div>
        <div className="detail-commerce-badge-row">
          {(offer.series?.trim() || "組合優惠") !== (preview ? "新品預告" : "組合優惠") && (
            <p className="series-label">
              {offer.series?.trim() || "組合優惠"}
            </p>
          )}

          <span className="detail-commerce-badge">
            {preview ? "新品預告" : "組合優惠"}
          </span>
        </div>

        <h1>{offer.name}</h1>

        {offer.cardSubtitle ? (
          <p className="detail-description">
            {offer.cardSubtitle}
          </p>
        ) : null}
      </div>
    </div>

    <section
      className="detail-price-hero-v273"
      aria-label={preview ? "預告價格" : "優惠價格"}
    >
      <div>
        <p>{preview ? "預告價格" : "優惠價格"}</p>

        {offer.cardOriginalPriceText ? (
          <span className="original-price">
            {offer.cardOriginalPriceText}
          </span>
        ) : null}

        {offer.cardPriceText ? (
          <strong className="price">
            {splitBundlePriceRows(offer.cardPriceText).map((row,index) => <span key={index} style={{display:"block"}}>{row}</span>)}
          </strong>
        ) : null}
      </div>

      <div className="detail-price-actions-v273">
        {action}
      </div>
    </section>

    <section className="detail-info-block product-summary-card commerce-summary-v21">
      <h3>商品資訊</h3>

      <div className="product-info-lines product-info-lines-v316">
        {offer.spec ? (
          <div className="product-info-row-v316 product-spec-row-v316">
            <span className="product-info-label-v316">
              規格／組合內容
            </span>

            <p>{offer.spec}</p>
          </div>
        ) : null}

        {offer.expiryNote ? (
          <div className="product-info-row-v316 product-expiry-row-v316">
            <span className="product-info-label-v316">
              效期
            </span>

            <p>{offer.expiryNote}</p>
          </div>
        ) : null}
      </div>

      {offer.intro ? (
        <p className="product-intro-text">
          {offer.intro}
        </p>
      ) : null}
    </section>

    {!preview && <section
      className="detail-service-grid-v21"
      aria-label="購買服務提醒"
    >
      <div>
        <strong>滿額免運</strong>
        <span>滿 NT$3,000 享免運</span>
      </div>

      <div>
        <strong>宅配出貨</strong>
        <span>目前僅提供宅配</span>
      </div>

      <div>
        <strong>LINE 確認</strong>
        <span>庫存效期確認</span>
      </div>
    </section>}

    {/* Bundle Offer 03-07 */}

    {(offer.features?.length ?? 0) > 0 && (
      <section className="detail-info-block">
        <h3>商品特色</h3>

        {offer.features?.map(
          (bullet, index) => (
            <p
              key={`bundle-feature-${offer.id}-${index}`}
            >
              ・{bullet}
            </p>
          )
        )}
      </section>
    )}

    {(offer.expandedInfo?.length ?? 0) > 0 ? (
      <details className="detail-more-v377">
        <summary>
          <span>了解更多</span>
          <small>展開完整產品資訊</small>
        </summary>

        <div className="detail-more-content-v377">
          {offer.expandedInfo?.map(
            (item, index) => (
              <section
                key={`bundle-more-${offer.id}-${index}`}
              >
                <h4>{item.title}</h4>
                <p>{item.content}</p>
              </section>
            )
          )}
        </div>
      </details>
    ) : null}

    {(offer.suitableFor?.length ?? 0) > 0 && (
      <section className="detail-info-block">
        <h3>適合需求</h3>

        <div className="detail-suitable-tags">
          {offer.suitableFor?.map(
            (item, index) => (
              <span
                key={`bundle-suitable-${offer.id}-${index}`}
              >
                {item}
              </span>
            )
          )}
        </div>
      </section>
    )}

    {offer.usage ? (
      <section className="detail-info-block">
        <h3>使用方式</h3>
        <p>{offer.usage}</p>
      </section>
    ) : null}
  </>;
}
