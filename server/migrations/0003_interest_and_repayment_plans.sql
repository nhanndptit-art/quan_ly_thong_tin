ALTER TABLE debts ADD COLUMN interest_method TEXT NOT NULL DEFAULT 'none'
  CHECK (interest_method IN ('none', 'simple', 'compound'));
ALTER TABLE debts ADD COLUMN interest_rate_tenths INTEGER NOT NULL DEFAULT 0
  CHECK (interest_rate_tenths BETWEEN 0 AND 1000);
ALTER TABLE debts ADD COLUMN interest_cycle TEXT NOT NULL DEFAULT 'calendar_month'
  CHECK (interest_cycle IN ('calendar_month', 'anniversary'));
ALTER TABLE debts ADD COLUMN interest_start_date TEXT;
ALTER TABLE debts ADD COLUMN repayment_type TEXT NOT NULL DEFAULT 'none'
  CHECK (repayment_type IN ('none', 'due_date', 'monthly'));
ALTER TABLE debts ADD COLUMN monthly_due_day INTEGER
  CHECK (monthly_due_day BETWEEN 1 AND 31);
ALTER TABLE debts ADD COLUMN monthly_amount INTEGER
  CHECK (monthly_amount IS NULL OR monthly_amount > 0);
ALTER TABLE debts ADD COLUMN repayment_start_date TEXT;

UPDATE debts SET repayment_type = 'due_date' WHERE due_date IS NOT NULL;

CREATE TABLE repayment_installments (
  id TEXT PRIMARY KEY NOT NULL,
  debt_id TEXT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL,
  due_date TEXT NOT NULL,
  expected_amount INTEGER NOT NULL CHECK (expected_amount > 0),
  paid_amount INTEGER NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (debt_id, period_key)
);

ALTER TABLE payments ADD COLUMN principal_amount INTEGER NOT NULL DEFAULT 0
  CHECK (principal_amount >= 0);
ALTER TABLE payments ADD COLUMN interest_amount INTEGER NOT NULL DEFAULT 0
  CHECK (interest_amount >= 0);
ALTER TABLE payments ADD COLUMN installment_id TEXT
  REFERENCES repayment_installments(id) ON DELETE SET NULL;

UPDATE payments SET principal_amount = amount WHERE principal_amount = 0 AND interest_amount = 0;

CREATE TABLE debt_ledger (
  id TEXT PRIMARY KEY NOT NULL,
  debt_id TEXT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL
    CHECK (event_type IN ('debt_created', 'interest_accrual', 'payment', 'interest_settings_changed', 'repayment_plan_changed')),
  occurred_at TEXT NOT NULL,
  period_key TEXT,
  amount INTEGER NOT NULL DEFAULT 0 CHECK (amount >= 0),
  principal_delta INTEGER NOT NULL DEFAULT 0,
  interest_delta INTEGER NOT NULL DEFAULT 0,
  principal_after INTEGER NOT NULL CHECK (principal_after >= 0),
  interest_after INTEGER NOT NULL CHECK (interest_after >= 0),
  interest_rate_tenths INTEGER,
  payment_id TEXT REFERENCES payments(id) ON DELETE CASCADE,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO debt_ledger (
  id, debt_id, event_type, occurred_at, amount, principal_delta, interest_delta,
  principal_after, interest_after, payment_id, note, created_at
)
SELECT
  p.id, p.debt_id, 'payment', p.paid_at, p.amount, -p.principal_amount, -p.interest_amount,
  MAX(0, d.amount - SUM(p.principal_amount) OVER (
    PARTITION BY p.debt_id ORDER BY p.paid_at, p.created_at, p.id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  )),
  MAX(0, SUM(-p.interest_amount) OVER (
    PARTITION BY p.debt_id ORDER BY p.paid_at, p.created_at, p.id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  )),
  p.id, p.note, p.created_at
FROM payments p
JOIN debts d ON d.id = p.debt_id;

INSERT INTO debt_ledger (
  id, debt_id, event_type, occurred_at, amount, principal_after, interest_after, created_at
)
SELECT
  'opening-' || d.id, d.id, 'debt_created', d.created_at, d.amount, d.amount, 0, d.created_at
FROM debts d;

CREATE UNIQUE INDEX idx_debt_ledger_interest_period
  ON debt_ledger(debt_id, period_key)
  WHERE event_type = 'interest_accrual';
CREATE UNIQUE INDEX idx_debt_ledger_payment
  ON debt_ledger(payment_id)
  WHERE payment_id IS NOT NULL;
CREATE INDEX idx_debt_ledger_debt_date ON debt_ledger(debt_id, occurred_at DESC, created_at DESC);
CREATE INDEX idx_installments_debt_due ON repayment_installments(debt_id, due_date, paid_amount);
