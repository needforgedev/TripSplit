-- Custom migration: cross-row integrity that CHECK constraints cannot express.
--
-- Invariant (mirrors src/services validation and the domain split engine):
--   for every expense, SUM(expense_splits.amount_cents) = expenses.amount_cents.
--
-- Implemented as DEFERRABLE constraint triggers so the application can insert
-- an expense and its splits in one transaction — validation runs at COMMIT.
-- Note: removing a member who is referenced by expenses is already blocked by
-- the ON DELETE RESTRICT foreign keys in 0000_core.sql; no trigger needed.

CREATE OR REPLACE FUNCTION check_expense_splits_sum() RETURNS trigger AS $$
DECLARE
  target uuid;
  expense_amount bigint;
  splits_total bigint;
BEGIN
  IF TG_TABLE_NAME = 'expenses' THEN
    target := NEW.id;
  ELSE
    target := COALESCE(NEW.expense_id, OLD.expense_id);
  END IF;

  SELECT amount_cents INTO expense_amount FROM expenses WHERE id = target;
  -- Expense already deleted (cascade is removing its splits): nothing to check.
  IF expense_amount IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(SUM(amount_cents), 0) INTO splits_total
  FROM expense_splits WHERE expense_id = target;

  IF splits_total <> expense_amount THEN
    RAISE EXCEPTION 'Splits (%) must sum to the expense amount (%) for expense %',
      splits_total, expense_amount, target;
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint

CREATE CONSTRAINT TRIGGER expense_splits_sum_check
AFTER INSERT OR UPDATE OR DELETE ON expense_splits
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_expense_splits_sum();
--> statement-breakpoint

CREATE CONSTRAINT TRIGGER expenses_splits_sum_check
AFTER INSERT OR UPDATE OF amount_cents ON expenses
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_expense_splits_sum();
