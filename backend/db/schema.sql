CREATE TABLE IF NOT EXISTS users (
  user_id         SERIAL PRIMARY KEY,
  username        VARCHAR(50)  NOT NULL UNIQUE,
  password_hash   VARCHAR(100) NOT NULL,
  role            VARCHAR(10)  NOT NULL CHECK (role IN ('Admin', 'Rider')),
  account_status  VARCHAR(10)  NOT NULL DEFAULT 'Active'
                  CHECK (account_status IN ('Active', 'Inactive')),
  failed_attempts INTEGER      NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Stores login sessions (used by the connect-pg-simple package)
CREATE TABLE IF NOT EXISTS session (
  sid    VARCHAR      PRIMARY KEY,
  sess   JSON         NOT NULL,
  expire TIMESTAMP(6) NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expire_idx ON session (expire);

-- ===== Sprint 2: records and orders =====
CREATE TABLE IF NOT EXISTS customers (
  customer_id     SERIAL PRIMARY KEY,
  name            VARCHAR(100) NOT NULL,
  phone           VARCHAR(20)  NOT NULL UNIQUE,
  default_address TEXT         NOT NULL,
  landmark        VARCHAR(200),
  language        VARCHAR(10)  NOT NULL DEFAULT 'Urdu' CHECK (language IN ('Urdu', 'English')),
  notes           TEXT,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shops (
  shop_id        SERIAL PRIMARY KEY,
  shop_name      VARCHAR(100) NOT NULL,
  address        TEXT         NOT NULL,
  contact_number VARCHAR(20)  NOT NULL,
  payment_terms  TEXT,
  status         VARCHAR(10)  NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive'))
);

CREATE TABLE IF NOT EXISTS zones (
  zone_id      SERIAL PRIMARY KEY,
  zone_name    VARCHAR(100)  NOT NULL UNIQUE,
  delivery_fee NUMERIC(10,2) NOT NULL CHECK (delivery_fee >= 0)
);

CREATE TABLE IF NOT EXISTS riders (
  rider_id            SERIAL PRIMARY KEY,
  user_id             INTEGER      NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
  name                VARCHAR(100) NOT NULL,
  phone               VARCHAR(20)  NOT NULL,
  availability_status VARCHAR(12)  NOT NULL DEFAULT 'Unavailable'
                      CHECK (availability_status IN ('Available', 'Unavailable'))
);

CREATE TABLE IF NOT EXISTS orders (
  order_id           SERIAL PRIMARY KEY,
  customer_id        INTEGER NOT NULL REFERENCES customers,
  shop_id            INTEGER NOT NULL REFERENCES shops,
  zone_id            INTEGER NOT NULL REFERENCES zones,
  created_by         INTEGER NOT NULL REFERENCES users,
  order_source       VARCHAR(12) NOT NULL CHECK (order_source IN ('Message', 'Voice note', 'Photo', 'Call')),
  delivery_address   TEXT        NOT NULL,
  contact_phone      VARCHAR(20) NOT NULL,
  landmark           VARCHAR(200),
  delivery_note      TEXT,
  order_status       VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (order_status IN
    ('Pending', 'Confirmed', 'Assigned', 'Picked Up', 'Out for Delivery',
     'Delivered', 'Failed Delivery', 'Cancelled')),
  items_subtotal     NUMERIC(10,2) NOT NULL DEFAULT 0,
  delivery_fee       NUMERIC(10,2) NOT NULL CHECK (delivery_fee >= 0),
  total_amount       NUMERIC(10,2) NOT NULL DEFAULT 0,
  customer_agreed_at TIMESTAMPTZ,
  cancel_reason      TEXT,
  return_note        TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  order_item_id    SERIAL PRIMARY KEY,
  order_id         INTEGER       NOT NULL REFERENCES orders ON DELETE CASCADE,
  product_name     VARCHAR(100)  NOT NULL,
  quantity         NUMERIC(8,2)  NOT NULL CHECK (quantity > 0),
  unit             VARCHAR(20),
  unit_price       NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
  line_total       NUMERIC(10,2) NOT NULL,
  allow_substitute BOOLEAN       NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS order_history (
  history_id SERIAL PRIMARY KEY,
  order_id   INTEGER     NOT NULL REFERENCES orders ON DELETE CASCADE,
  old_status VARCHAR(20),
  new_status VARCHAR(20) NOT NULL,
  changed_by INTEGER     NOT NULL REFERENCES users,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note       TEXT
);

-- ===== Sprint 3: delivery and cash =====
CREATE TABLE IF NOT EXISTS deliveries (
  delivery_id    SERIAL PRIMARY KEY,
  order_id       INTEGER     NOT NULL REFERENCES orders ON DELETE CASCADE,
  rider_id       INTEGER     NOT NULL REFERENCES riders,
  outcome        VARCHAR(12) NOT NULL DEFAULT 'In Progress'
                 CHECK (outcome IN ('In Progress', 'Delivered', 'Failed', 'Reassigned', 'Cancelled')),
  failure_reason TEXT,
  assigned_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  picked_up_at   TIMESTAMPTZ,
  ended_at       TIMESTAMPTZ
);
-- An order can have only one active attempt
CREATE UNIQUE INDEX IF NOT EXISTS one_active_delivery
  ON deliveries (order_id) WHERE outcome = 'In Progress';

CREATE TABLE IF NOT EXISTS payments (
  payment_id        SERIAL PRIMARY KEY,
  order_id          INTEGER       NOT NULL UNIQUE REFERENCES orders ON DELETE CASCADE,
  amount_due        NUMERIC(10,2) NOT NULL,
  amount_collected  NUMERIC(10,2) CHECK (amount_collected >= 0),
  difference_reason TEXT,
  payment_status    VARCHAR(12)   NOT NULL DEFAULT 'Pending' CHECK (payment_status IN
                    ('Pending', 'Collected', 'Handed Over', 'Verified', 'Not Required')),
  collected_by      INTEGER REFERENCES users,
  collected_at      TIMESTAMPTZ,
  handed_over_at    TIMESTAMPTZ,
  verified_by       INTEGER REFERENCES users,
  verified_at       TIMESTAMPTZ
);
-- Payment rows for orders made before Sprint 3
INSERT INTO payments (order_id, amount_due, payment_status)
SELECT order_id, total_amount,
       CASE WHEN order_status = 'Cancelled' THEN 'Not Required' ELSE 'Pending' END
FROM orders
ON CONFLICT (order_id) DO NOTHING;

-- Phones that asked to be notified of new deliveries
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint    TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Last agreed price of each item at each shop, used only to suggest prices
CREATE TABLE IF NOT EXISTS shop_prices (
  price_id    SERIAL PRIMARY KEY,
  shop_id     INTEGER NOT NULL REFERENCES shops(shop_id) ON DELETE CASCADE,
  item_name   VARCHAR(100) NOT NULL,
  unit        VARCHAR(20) NOT NULL DEFAULT '',
  unit_price  NUMERIC(10,2) NOT NULL CHECK (unit_price >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- "atta" and "Atta" are the same item
CREATE UNIQUE INDEX IF NOT EXISTS shop_prices_item ON shop_prices (shop_id, lower(item_name), lower(unit));

-- Only the first time: start the list from orders that customers already agreed to
INSERT INTO shop_prices (shop_id, item_name, unit, unit_price, updated_at)
SELECT DISTINCT ON (o.shop_id, lower(i.product_name), lower(COALESCE(i.unit, '')))
       o.shop_id, i.product_name, COALESCE(i.unit, ''), i.unit_price, o.customer_agreed_at
FROM order_items i JOIN orders o USING (order_id)
WHERE o.customer_agreed_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM shop_prices)
ORDER BY o.shop_id, lower(i.product_name), lower(COALESCE(i.unit, '')), o.customer_agreed_at DESC
ON CONFLICT DO NOTHING;
