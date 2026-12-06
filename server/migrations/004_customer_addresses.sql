CREATE TABLE customer_addresses (
 id UUID PRIMARY KEY,
 customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 label VARCHAR(80) NOT NULL,
 recipient_name VARCHAR(200) NOT NULL,
 phone VARCHAR(11) NOT NULL CHECK (phone ~ '^09[0-9]{9}$'),
 province VARCHAR(80) NOT NULL,
 city VARCHAR(80) NOT NULL,
 postal_code VARCHAR(10) NOT NULL CHECK (postal_code ~ '^[0-9]{10}$'),
 address_line VARCHAR(1000) NOT NULL,
 building VARCHAR(50) NOT NULL DEFAULT '',
 unit VARCHAR(50) NOT NULL DEFAULT '',
 is_default BOOLEAN NOT NULL DEFAULT false,
 revision INTEGER NOT NULL DEFAULT 0 CHECK (revision >= 0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 CHECK (length(trim(label))>0 AND length(trim(recipient_name))>0 AND length(trim(province))>0 AND length(trim(city))>0 AND length(trim(address_line))>0)
);
CREATE INDEX customer_addresses_owner ON customer_addresses(customer_id);
CREATE UNIQUE INDEX customer_addresses_default ON customer_addresses(customer_id) WHERE is_default;
