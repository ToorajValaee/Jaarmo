CREATE TABLE customers (
 id UUID PRIMARY KEY, phone VARCHAR(11) NOT NULL UNIQUE CHECK(phone ~ '^09[0-9]{9}$'),
 full_name TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), last_login_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE customer_sessions (token_hash CHAR(64) PRIMARY KEY, customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);
CREATE INDEX customer_sessions_expiry ON customer_sessions(expires_at);
CREATE TABLE customer_otps (id UUID PRIMARY KEY, phone VARCHAR(11) NOT NULL, code_hash CHAR(64) NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, consumed BOOLEAN NOT NULL DEFAULT false, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE INDEX customer_otps_phone ON customer_otps(phone, created_at DESC);
CREATE TABLE commerce_settings (id INTEGER PRIMARY KEY CHECK(id=1), config JSONB NOT NULL DEFAULT '{}', secrets TEXT, revision INTEGER NOT NULL DEFAULT 0);
INSERT INTO commerce_settings(id) VALUES(1);
ALTER TABLE orders ADD COLUMN customer_id UUID REFERENCES customers(id);
ALTER TABLE orders ADD COLUMN fulfillment_status TEXT NOT NULL DEFAULT 'new' CHECK(fulfillment_status IN ('new','preparing','shipped','delivered','cancelled'));
ALTER TABLE orders ADD COLUMN tracking_number TEXT NOT NULL DEFAULT '';
CREATE INDEX orders_customer ON orders(customer_id,created_at DESC);
CREATE TABLE payments (
 id UUID PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
 customer_id UUID NOT NULL REFERENCES customers(id), method TEXT NOT NULL CHECK(method IN ('card','zarinpal','digipay')),
 status TEXT NOT NULL CHECK(status IN ('pending','review','paid','rejected','failed')),
 amount_rial NUMERIC(20,0) NOT NULL CHECK(amount_rial>0), authority TEXT, reference TEXT,
 provider_config TEXT, callback_token CHAR(64) NOT NULL, gateway_type INTEGER,
 receipt_key TEXT, review_note TEXT NOT NULL DEFAULT '', reviewed_by TEXT, reviewed_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX payments_authority ON payments(method,authority) WHERE authority IS NOT NULL;
CREATE UNIQUE INDEX payments_one_paid_order ON payments(order_id) WHERE status='paid';
CREATE UNIQUE INDEX payments_one_open_order ON payments(order_id) WHERE status IN ('pending','review');
CREATE INDEX payments_review ON payments(status,created_at DESC);
CREATE TABLE payment_events (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, payment_id UUID NOT NULL REFERENCES payments(id), actor TEXT NOT NULL, event TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE order_events (id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id), actor TEXT NOT NULL, status TEXT NOT NULL, tracking_number TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
ALTER TABLE payments ADD COLUMN checkout_url TEXT;
ALTER TABLE payments ADD COLUMN callback_data JSONB;
