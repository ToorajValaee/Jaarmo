-- Flush deferred legacy-import checks before changing table constraints.
SET CONSTRAINTS ALL IMMEDIATE;
-- Catalog products have a fixed price, without invented ingredient weights or component prices.
ALTER TABLE orders DROP CONSTRAINT orders_pricing_source_check;
ALTER TABLE orders ADD CONSTRAINT orders_pricing_source_check CHECK (pricing_source IN ('calculated','historical','catalog'));
ALTER TABLE order_items DROP CONSTRAINT order_items_pricing_source_check;
ALTER TABLE order_items ADD CONSTRAINT order_items_pricing_source_check CHECK (pricing_source IN ('calculated','historical','catalog'));
ALTER TABLE orders ADD CONSTRAINT catalog_order_amount CHECK (pricing_source <> 'catalog' OR (order_type = 'prefilled_jar' AND total_amount IS NOT NULL AND total_amount > 0));
ALTER TABLE order_items ADD CONSTRAINT catalog_item_amount CHECK (pricing_source <> 'catalog' OR (product_reference IS NOT NULL AND unit_price IS NOT NULL AND unit_price > 0));
CREATE OR REPLACE FUNCTION check_order_totals() RETURNS TRIGGER LANGUAGE plpgsql AS $$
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
    IF FOUND AND header.pricing_source = 'catalog' THEN
      IF header.total_amount IS DISTINCT FROM (SELECT sum(line_total) FROM order_items WHERE order_id = target)
        OR EXISTS (SELECT 1 FROM order_items WHERE order_id = target AND (pricing_source <> 'catalog' OR product_reference IS NULL)) THEN
        RAISE EXCEPTION 'Catalog order totals do not match its items' USING ERRCODE = '23514';
      END IF;
    ELSIF FOUND AND header.pricing_source = 'calculated' THEN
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

SET CONSTRAINTS ALL DEFERRED;
