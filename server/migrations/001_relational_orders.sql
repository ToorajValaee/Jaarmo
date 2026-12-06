CREATE TABLE submission_references (
  id TEXT PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 150),
  kind TEXT NOT NULL CHECK (kind IN ('order', 'inquiry')),
  source TEXT NOT NULL CHECK (source IN ('web', 'browser_import', 'legacy_migration')),
  request_fingerprint CHAR(64) NOT NULL CHECK (request_fingerprint ~ '^[a-f0-9]{64}$'),
  created_at TIMESTAMPTZ NOT NULL,
  UNIQUE (id, kind)
);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  record_kind TEXT NOT NULL DEFAULT 'order' CHECK (record_kind = 'order'),
  order_type TEXT NOT NULL CHECK (order_type IN ('custom_jar', 'prefilled_jar', 'single_nut_jar', 'legacy')),
  legacy_order_type TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  shipping_address TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK (status IN ('new', 'contacted', 'reserved')),
  currency CHAR(3) NOT NULL DEFAULT 'IRR' CHECK (currency ~ '^[A-Z]{3}$'),
  total_amount NUMERIC(20,4) CHECK (total_amount >= 0),
  total_grams NUMERIC(16,6) CHECK (total_grams >= 0),
  pricing_source TEXT NOT NULL CHECK (pricing_source IN ('calculated', 'historical')),
  variant_interest TEXT NOT NULL DEFAULT '',
  inquiry_type TEXT NOT NULL CHECK (inquiry_type IN ('private_tasting', 'corporate_gifting', 'vip_reserve', 'event_curation')),
  order_category TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  customization JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(customization) = 'object'),
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (pricing_source <> 'calculated' OR (total_amount IS NOT NULL AND total_grams IS NOT NULL AND total_grams > 0)),
  FOREIGN KEY (id, record_kind) REFERENCES submission_references(id, kind) ON DELETE CASCADE
);

CREATE TABLE order_items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position > 0),
  product_reference TEXT,
  packaging_reference TEXT,
  name_snapshot TEXT NOT NULL,
  packaging_name_snapshot TEXT NOT NULL,
  packaging_size_snapshot TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(20,4) CHECK (unit_price >= 0),
  packaging_amount NUMERIC(20,4) CHECK (packaging_amount >= 0),
  ingredients_amount NUMERIC(20,4) CHECK (ingredients_amount >= 0),
  line_total NUMERIC(20,4) CHECK (line_total >= 0),
  total_grams NUMERIC(16,6) CHECK (total_grams >= 0),
  pricing_source TEXT NOT NULL CHECK (pricing_source IN ('calculated', 'historical')),
  UNIQUE (order_id, position),
  CHECK (line_total IS NOT DISTINCT FROM unit_price * quantity),
  CHECK (pricing_source <> 'calculated' OR (
    packaging_amount IS NOT NULL AND ingredients_amount IS NOT NULL AND unit_price IS NOT NULL
    AND unit_price = packaging_amount + ingredients_amount AND total_grams IS NOT NULL AND total_grams > 0
  ))
);

CREATE TABLE order_item_ingredients (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_item_id BIGINT NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position > 0),
  ingredient_reference TEXT,
  name_snapshot TEXT NOT NULL,
  persian_name_snapshot TEXT,
  grams NUMERIC(16,6) CHECK (grams >= 0),
  unit_price_per_gram NUMERIC(20,6) CHECK (unit_price_per_gram >= 0),
  line_amount NUMERIC(20,4) CHECK (line_amount >= 0),
  UNIQUE (order_item_id, position),
  CHECK (unit_price_per_gram IS NULL OR (
    grams IS NOT NULL AND grams > 0 AND line_amount IS NOT NULL AND line_amount = round(grams * unit_price_per_gram, 4)
  ))
);

CREATE TABLE inquiries (
  id TEXT PRIMARY KEY,
  record_kind TEXT NOT NULL DEFAULT 'inquiry' CHECK (record_kind = 'inquiry'),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  inquiry_type TEXT NOT NULL CHECK (inquiry_type IN ('private_tasting', 'corporate_gifting', 'vip_reserve', 'event_curation')),
  variant_interest TEXT NOT NULL DEFAULT '',
  source_order_type TEXT,
  status TEXT NOT NULL CHECK (status IN ('new', 'contacted', 'reserved')),
  notes TEXT NOT NULL DEFAULT '',
  shipping_address TEXT NOT NULL DEFAULT '',
  order_category TEXT NOT NULL DEFAULT '',
  custom_label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (id, record_kind) REFERENCES submission_references(id, kind) ON DELETE CASCADE
);

CREATE INDEX submission_references_created_at_idx ON submission_references(created_at DESC, id);
CREATE INDEX orders_status_created_at_idx ON orders(status, created_at DESC);
CREATE INDEX orders_created_at_idx ON orders(created_at DESC, id);
CREATE INDEX orders_customer_phone_idx ON orders(customer_phone);
CREATE INDEX inquiries_status_created_at_idx ON inquiries(status, created_at DESC);
CREATE INDEX inquiries_created_at_idx ON inquiries(created_at DESC, id);
CREATE INDEX inquiries_customer_phone_idx ON inquiries(customer_phone);

-- Check the complete order at commit, after its items and ingredients have been inserted.
CREATE FUNCTION check_order_totals() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE targets TEXT[]; target TEXT; header orders%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME = 'orders' THEN
    IF TG_OP = 'DELETE' THEN targets := ARRAY[OLD.id];
    ELSIF TG_OP = 'INSERT' THEN targets := ARRAY[NEW.id];
    ELSE targets := ARRAY[OLD.id, NEW.id]; END IF;
  ELSIF TG_TABLE_NAME = 'order_items' THEN
    IF TG_OP = 'DELETE' THEN targets := ARRAY[OLD.order_id];
    ELSIF TG_OP = 'INSERT' THEN targets := ARRAY[NEW.order_id];
    ELSE targets := ARRAY[OLD.order_id, NEW.order_id]; END IF;
  ELSE
    IF TG_OP = 'DELETE' THEN SELECT array_agg(order_id) INTO targets FROM order_items WHERE id = OLD.order_item_id;
    ELSIF TG_OP = 'INSERT' THEN SELECT array_agg(order_id) INTO targets FROM order_items WHERE id = NEW.order_item_id;
    ELSE SELECT array_agg(order_id) INTO targets FROM order_items WHERE id IN (OLD.order_item_id, NEW.order_item_id); END IF;
  END IF;
  FOREACH target IN ARRAY coalesce(targets, ARRAY[]::TEXT[]) LOOP
    SELECT * INTO header FROM orders WHERE id = target FOR UPDATE;
    IF FOUND AND header.pricing_source = 'calculated' THEN
      IF header.total_amount IS DISTINCT FROM (SELECT sum(line_total) FROM order_items WHERE order_id = target)
        OR header.total_grams IS DISTINCT FROM (SELECT sum(total_grams * quantity) FROM order_items WHERE order_id = target)
        OR EXISTS (
          SELECT 1 FROM order_items item WHERE item.order_id = target AND (
            item.pricing_source <> 'calculated'
            OR item.ingredients_amount IS DISTINCT FROM (SELECT sum(line_amount) FROM order_item_ingredients WHERE order_item_id = item.id)
            OR item.total_grams IS DISTINCT FROM (SELECT sum(grams) FROM order_item_ingredients WHERE order_item_id = item.id)
            OR EXISTS (SELECT 1 FROM order_item_ingredients WHERE order_item_id = item.id AND unit_price_per_gram IS NULL)
          )
        ) THEN
        RAISE EXCEPTION 'Order totals do not match its items and ingredients' USING ERRCODE = '23514';
      END IF;
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;
CREATE CONSTRAINT TRIGGER orders_totals_check AFTER INSERT OR UPDATE OR DELETE ON orders
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_totals();
CREATE CONSTRAINT TRIGGER order_items_totals_check AFTER INSERT OR UPDATE OR DELETE ON order_items
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_totals();
CREATE CONSTRAINT TRIGGER order_ingredients_totals_check AFTER INSERT OR UPDATE OR DELETE ON order_item_ingredients
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_order_totals();
