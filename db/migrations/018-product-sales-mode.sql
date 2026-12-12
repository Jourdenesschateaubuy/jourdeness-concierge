BEGIN;

ALTER TABLE products
    ADD COLUMN sales_mode TEXT NOT NULL DEFAULT 'retail';

ALTER TABLE products
    ADD CONSTRAINT products_sales_mode_check
    CHECK (sales_mode IN ('retail', 'display_only'));

COMMIT;
