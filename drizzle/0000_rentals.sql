CREATE TABLE sandbox_settings (
    owner TEXT PRIMARY KEY,
    small_price INTEGER NOT NULL DEFAULT 300 CHECK (small_price > 0),
    large_price INTEGER NOT NULL DEFAULT 600 CHECK (large_price > 0),
    paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0,1)),
    supply_budget INTEGER NOT NULL DEFAULT 100000 CHECK (supply_budget >= 0),
    revision INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE sandbox_orders (
    id TEXT PRIMARY KEY,
    owner TEXT NOT NULL REFERENCES sandbox_settings(owner),
    wallet TEXT NOT NULL,
    recipient TEXT,
    package INTEGER NOT NULL CHECK (package IN (65000,131000)),
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
    price INTEGER NOT NULL CHECK (price > 0),
    cost INTEGER NOT NULL CHECK (cost >= 0),
    created INTEGER NOT NULL,
    paid INTEGER,
    delivered INTEGER,
    refunded INTEGER,
    cancelled INTEGER,
    CHECK (paid IS NULL OR cancelled IS NULL),
    CHECK (delivered IS NULL OR (paid IS NOT NULL AND refunded IS NULL)),
    CHECK (refunded IS NULL OR paid IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX sandbox_orders_by_owner ON sandbox_orders(owner, created DESC);
