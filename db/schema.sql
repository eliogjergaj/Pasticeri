-- Pasticeri Seven – database schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  username      VARCHAR(60) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(80) NOT NULL,
  slug       VARCHAR(80) UNIQUE NOT NULL,
  emoji      VARCHAR(8) DEFAULT '🍰',
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  name        VARCHAR(120) NOT NULL,
  description TEXT,
  price       NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  unit        VARCHAR(30) NOT NULL DEFAULT 'copë',   -- copë, kg, tavë, kuti...
  image_url   TEXT,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Photo credit for stock/Commons images (author + license), shown on /kreditet
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_credit TEXT;

-- Every choice in the cake builder is a row here, so the shop can change
-- prices or add new flavours from the admin panel without touching code.
-- category: size | tiers | shape | sponge | filling | frosting | decoration | theme | font | writing
CREATE TABLE IF NOT EXISTS cake_options (
  id         SERIAL PRIMARY KEY,
  category   VARCHAR(20) NOT NULL,
  name       VARCHAR(80) NOT NULL,
  price      NUMERIC(10,2) NOT NULL DEFAULT 0,
  meta       JSONB NOT NULL DEFAULT '{}',   -- e.g. {"servings":12} or {"color":"#5b3a29"} or {"icon":"strawberry"}
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_cake_options_category ON cake_options(category);

-- Photo gallery: either an uploaded photo or a link to an Instagram post (shown as an embed)
CREATE TABLE IF NOT EXISTS gallery_items (
  id            SERIAL PRIMARY KEY,
  image_url     TEXT,
  instagram_url TEXT,
  caption       VARCHAR(200),
  sort_order    INT NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(120) NOT NULL,
  phone      VARCHAR(30) UNIQUE NOT NULL,
  email      VARCHAR(160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id            SERIAL PRIMARY KEY,
  order_code    VARCHAR(20) UNIQUE NOT NULL,
  customer_id   INT REFERENCES customers(id) ON DELETE SET NULL,
  customer_name VARCHAR(120) NOT NULL,
  phone         VARCHAR(30) NOT NULL,
  email         VARCHAR(160),
  fulfillment   VARCHAR(10) NOT NULL CHECK (fulfillment IN ('pickup','delivery')),
  address       TEXT,
  wanted_date   DATE NOT NULL,
  wanted_time   VARCHAR(10),
  notes         TEXT,
  status        VARCHAR(20) NOT NULL DEFAULT 'new'
                CHECK (status IN ('new','confirmed','in_progress','ready','completed','cancelled')),
  subtotal      NUMERIC(10,2) NOT NULL,
  delivery_fee  NUMERIC(10,2) NOT NULL DEFAULT 0,
  total         NUMERIC(10,2) NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status  ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_wanted  ON orders(wanted_date);

CREATE TABLE IF NOT EXISTS order_items (
  id          SERIAL PRIMARY KEY,
  order_id    INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_type   VARCHAR(12) NOT NULL CHECK (item_type IN ('product','custom_cake')),
  product_id  INT REFERENCES products(id) ON DELETE SET NULL,
  name        VARCHAR(160) NOT NULL,
  quantity    INT NOT NULL CHECK (quantity > 0),
  unit_price  NUMERIC(10,2) NOT NULL,
  line_total  NUMERIC(10,2) NOT NULL,
  cake_config JSONB             -- full design of a custom cake (readable labels + ids)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
