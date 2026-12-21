-- UX14. Existing orders and LINE identities are unchanged.
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS crm_profile jsonb NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS crm_archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS crm_revision integer NOT NULL DEFAULT 0;
ALTER TABLE customer_purchases
  ADD COLUMN IF NOT EXISTS crm_channel text,
  ADD COLUMN IF NOT EXISTS crm_removed_at timestamptz;
ALTER TABLE customer_purchase_items
  ADD COLUMN IF NOT EXISTS crm_details jsonb;
CREATE TABLE IF NOT EXISTS crm_journal (
  id bigserial PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers(id),
  entry_date date NOT NULL, channel text NOT NULL, content text NOT NULL,
  removed_at timestamptz
);
CREATE INDEX IF NOT EXISTS crm_journal_person ON crm_journal(customer_id, entry_date);
CREATE TABLE IF NOT EXISTS crm_presets (
  id bigserial PRIMARY KEY, name text NOT NULL, qty int NOT NULL,
  unit text NOT NULL, price int NOT NULL, days int NOT NULL, lead_days int NOT NULL,
  UNIQUE(name,qty,unit)
);
