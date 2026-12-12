export type V4ProductInfoProps = {
  id: string | number;
  spec: string;
  expiry: string;
  expiring: boolean;
  expiryPrimary: string;
  expirySecondary?: string;
  intro: string;
  features: readonly string[];
  expandedInfo: readonly { title: string; content: string }[];
  suitableFor: readonly string[];
  usage: string;
  category: string;
  displayOnly?: boolean;
};

export default function V4ProductInfo({
  id, spec, expiry, expiring, expiryPrimary, expirySecondary,
  intro, features, expandedInfo, suitableFor, usage, category, displayOnly = false,
}: V4ProductInfoProps) {
  return (
    <>
              <section className="detail-info-block product-summary-card commerce-summary-v21">
                <h3>商品資訊</h3>

                <div className="product-info-lines product-info-lines-v316">
                  <div className="product-info-row-v316 product-spec-row-v316">
                    <span className="product-info-label-v316">規格／組合內容</span>
                    <p>{spec}</p>
                  </div>

                  {expiry && (
                    <div className="product-info-row-v316 product-expiry-row-v316">
                      <span className="product-info-label-v316">
                        {expiring ? "即期／效期" : "效期"}
                      </span>
                      <p>
                        <strong>{expiryPrimary}</strong>
                        {expirySecondary && (
                          <small>{expirySecondary}</small>
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {intro && (
                  <p className="product-intro-text">{intro}</p>
                )}
              </section>

              {!displayOnly && <section className="detail-service-grid-v21" aria-label="購買服務提醒">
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

              <section className="detail-info-block">
                <h3>商品特色</h3>
                {features.map((bullet) => (
                  <p key={bullet}>・{bullet}</p>
                ))}
              </section>

              {expandedInfo.length ? (
                <details className="detail-more-v377">
                  <summary>
                    <span>了解更多</span>
                    <small>展開完整產品資訊</small>
                  </summary>
                  <div className="detail-more-content-v377">
                    {expandedInfo.map((item) => (
                      <section key={`${id}-${item.title}`}>
                        <h4>{item.title}</h4>
                        <p>{item.content}</p>
                      </section>
                    ))}
                  </div>
                </details>
              ) : null}

              <section className="detail-info-block">
                <h3>適合需求</h3>
                <div className="detail-suitable-tags">
                  {suitableFor.map((item) => (
                    <span key={`suitable-${id}-${item}`}>{item}</span>
                  ))}
                </div>
              </section>

              {usage && (
                <section className="detail-info-block">
                  <h3>{category === "保健食品" ? "食用方式" : "使用方式"}</h3>
                  <p>{usage}</p>
                </section>
              )}


    </>
  );
}