-- Finance Pro schema. One row per thing the old Google Sheet kept in a tab.

-- 'Expense log' + 'Income log' (input columns only; ₹/€/Month are computed by the app)
CREATE TABLE IF NOT EXISTS entries (
  id                bigserial PRIMARY KEY,
  kind              text NOT NULL CHECK (kind IN ('expense', 'income')),
  date              date NOT NULL,
  category          text NOT NULL,
  sub_category      text NOT NULL DEFAULT '',
  name              text NOT NULL,
  details           text NOT NULL DEFAULT '',
  note              text NOT NULL DEFAULT '',
  country           text NOT NULL CHECK (country IN ('India', 'Germany')),
  amount            numeric(14, 2) NOT NULL CHECK (amount >= 0),
  paid_from_type    text NOT NULL CHECK (paid_from_type IN ('Bank', 'Cash', 'Credit card')),
  paid_from_account text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entries_kind_date_idx ON entries (kind, date DESC);

-- 'Live balances' accounts/cards + hand-typed 'Net Worth' assets + 'Credit Cards' limits
CREATE TABLE IF NOT EXISTS accounts (
  name           text PRIMARY KEY,           -- must match entries.paid_from_account exactly
  type           text NOT NULL CHECK (type IN ('bank', 'cash', 'card', 'wallet', 'crypto', 'blocked', 'receivable')),
  currency       text NOT NULL DEFAULT 'INR' CHECK (currency IN ('INR', 'EUR')),
  opening        numeric(14, 2) NOT NULL DEFAULT 0, -- opening balance (cards: opening due, negative = credit)
  counted_from   date,                        -- only entries on/after this date move the balance
  credit_limit   numeric(14, 2),              -- cards, INR
  due_day        smallint CHECK (due_day BETWEEN 1 AND 31),
  low_balance    numeric(14, 2),              -- warn below this (INR)
  net_worth_only boolean NOT NULL DEFAULT false, -- asset typed by hand (crypto, receivable…), hidden from pickers
  position       integer NOT NULL DEFAULT 0,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- 'App Transfers' + the transfer table on 'Live balances'
CREATE TABLE IF NOT EXISTS transfers (
  id           bigserial PRIMARY KEY,
  date         date NOT NULL,
  from_account text NOT NULL,
  to_account   text NOT NULL,
  inr          numeric(14, 2) NOT NULL CHECK (inr > 0),
  note         text NOT NULL DEFAULT '',
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS transfers_date_idx ON transfers (date DESC);

-- 'App Loans' + liability rows of 'Net Worth'
CREATE TABLE IF NOT EXISTS loans (
  id                   text PRIMARY KEY,
  name                 text NOT NULL,
  principal            numeric(14, 2) NOT NULL DEFAULT 0,
  annual_rate          numeric(7, 3) NOT NULL DEFAULT 0,
  emi                  numeric(14, 2) NOT NULL DEFAULT 0,   -- 0 = informal loan (no schedule)
  emi_day              smallint NOT NULL DEFAULT 0,
  start_date           date,
  debit_account        text NOT NULL DEFAULT '',
  foreclosure_fee_pct  numeric(6, 3) NOT NULL DEFAULT 0,
  paid_installments    integer[] NOT NULL DEFAULT '{}',
  informal_outstanding numeric(14, 2),
  position             integer NOT NULL DEFAULT 0,
  updated_at           timestamptz NOT NULL DEFAULT now()
);

-- The bank's EMI schedule (old 'Loan' tab): drives the EMI reminder
CREATE TABLE IF NOT EXISTS emi_plans (
  id            text PRIMARY KEY,
  name          text NOT NULL,
  emi           numeric(14, 2) NOT NULL,
  emi_day       smallint,
  debit_account text NOT NULL DEFAULT '',
  loan_id       text REFERENCES loans (id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS emi_schedule (
  plan_id       text NOT NULL REFERENCES emi_plans (id) ON DELETE CASCADE,
  n             integer NOT NULL,
  due_date      date NOT NULL,
  emi           numeric(14, 2) NOT NULL,
  interest      numeric(14, 2),
  principal     numeric(14, 2),
  balance_after numeric(14, 2),
  paid          boolean NOT NULL DEFAULT false,
  PRIMARY KEY (plan_id, n)
);

-- 'App Budgets'
CREATE TABLE IF NOT EXISTS budgets (
  category text PRIMARY KEY,
  india    numeric(14, 2) NOT NULL DEFAULT 0, -- INR / month
  germany  numeric(14, 2) NOT NULL DEFAULT 0  -- EUR / month
);

-- 'App Settings' (rate, rate_source, …)
CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
