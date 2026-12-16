BEGIN;

-- Supplement the existing primary storefront_category without changing existing offers.
CREATE TABLE IF NOT EXISTS bundle_offer_catalog_categories (
    bundle_offer_id BIGINT NOT NULL REFERENCES bundle_offers(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES catalog_categories(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (bundle_offer_id, category_id)
);
CREATE INDEX IF NOT EXISTS bundle_offer_catalog_categories_category_idx
    ON bundle_offer_catalog_categories(category_id);

COMMIT;
