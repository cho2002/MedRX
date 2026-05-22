# MedRx – Database Transactions

## Overview

MedRx implements **8 database transactions** (6 non-conflicting + 2 conflicting) across all
critical business operations. All transactions use PostgreSQL's `BEGIN / COMMIT / ROLLBACK`
pattern on a dedicated client connection from the pool.

---

## Non-Conflicting Transactions

### T1 – Place Order

BEGIN;

-- Lock inventory
SELECT \* FROM inventory WHERE inventory_id = 13 FOR UPDATE;

-- Lock customer
SELECT \* FROM info WHERE id = 2 FOR UPDATE;

-- Deduct loyalty points
UPDATE customer
SET loyalty_points = loyalty_points - 10
WHERE info_id = 2;

-- Deduct wallet
UPDATE info
SET wallet_bal = wallet_bal - 200
WHERE id = 2;

-- Create order
INSERT INTO orders (customer_id, status, payment_mode, total_amt)
VALUES (2, 'PENDING', 'UPI', 500);

-- Insert order item
INSERT INTO order_item (order_id, inventory_id, quantity)
VALUES (25, 13, 2);

-- Reduce inventory
UPDATE inventory
SET quantity = quantity - 2
WHERE inventory_id = 13;

COMMIT;

Without this transaction, two simultaneous orders could both pass the stock check and both deduct from the same quantity, resulting in negative stock.

---

### T2 – Refund Order

BEGIN;

SELECT \* FROM orders WHERE order_id = 25 FOR UPDATE;

INSERT INTO order_resolution (order_id, resolution_no, resolution_type, description, status)
VALUES (25, 1, 'REFUND', 'Refund processed', 'APPROVED');

UPDATE orders
SET status = 'RETURNED'
WHERE order_id = 25;

UPDATE info
SET wallet_bal = wallet_bal + 500
WHERE id = (SELECT customer_id FROM orders WHERE order_id = 25);

UPDATE inventory
SET quantity = quantity + oi.quantity
FROM order_item oi
WHERE inventory.inventory_id = oi.inventory_id
AND oi.order_id = 25;

COMMIT;
If the wallet credit succeeds but stock restore fails (or vice versa), the system would be in an inconsistent state.

---

### T3 – Assign Delivery Agent

BEGIN;

INSERT INTO delivery_assignment (order_id, agent_id, status, attempts, earning)
VALUES (25, 24, 'ASSIGNED', 0, 70);

UPDATE deli_agent
SET current_status = 'BUSY'
WHERE info_id = 24;

COMMIT;

The agent must not be marked BUSY unless the assignment actually persists.

---

### T4 – Doctor Prescription Review

--APPROVE

BEGIN;

UPDATE orders
SET status = 'APPROVED',
reviewed_by = 3,
review_remarks = 'Valid prescription',
reviewed_at = NOW()
WHERE order_id = 25 AND status = 'PENDING';

COMMIT;

--REJECT

BEGIN;

UPDATE orders
SET status = 'CANCELLED',
reviewed_by = 3,
review_remarks = 'Invalid prescription',
reviewed_at = NOW()
WHERE order_id = 101 AND status = 'PENDING';

UPDATE inventory
SET quantity = quantity + oi.quantity
FROM order_item oi
WHERE inventory.inventory_id = oi.inventory_id
AND oi.order_id = 101;

COMMIT;

Stock must be restored atomically when an order is rejected; partial execution would leave inventory permanently under-reported.

---

### T5 – Update Delivery Status (On Delivery Completion)

BEGIN;

SELECT \* FROM delivery_assignment WHERE order_id = 101 FOR UPDATE;

UPDATE delivery_assignment
SET status = 'DELIVERED'
WHERE order_id = 101;

UPDATE orders
SET status = 'DELIVERED'
WHERE order_id = 101;

-- Pay agent
UPDATE info
SET wallet_bal = wallet_bal + 70
WHERE id = 2;

-- Pay suppliers
UPDATE info
SET wallet_bal = wallet_bal + supplier_earnings.earned
FROM (
SELECT inv.supplier_id,
SUM(oi.quantity _ inv.wholesale _ 0.95) AS earned
FROM order_item oi
JOIN inventory inv ON inv.inventory_id = oi.inventory_id
WHERE oi.order_id = 101
GROUP BY inv.supplier_id
) supplier_earnings
WHERE info.id = supplier_earnings.supplier_id;

-- Free agent
UPDATE deli_agent
SET current_status = 'AVAILABLE'
WHERE info_id = 2;

COMMIT;

### FAILED ORDER UPDATE

BEGIN;

UPDATE delivery_assignment
SET status = 'FAILED'
WHERE order_id = 101;

UPDATE orders
SET status = 'RETURNED'
WHERE order_id = 101;

UPDATE inventory
SET quantity = quantity + oi.quantity
FROM order_item oi
WHERE inventory.inventory_id = oi.inventory_id
AND oi.order_id = 101;

UPDATE deli_agent
SET current_status = 'AVAILABLE'
WHERE info_id = 2;

COMMIT;

Five separate tables change on a single delivery event. Any partial update corrupts financial balances and order state.

---

### T6 – Submit Complaint / Resolution

BEGIN;

INSERT INTO order_resolution (order_id, resolution_no, resolution_type, description, status)
VALUES (7, 2, 'RETURN', 'Damaged Packaging', 'PENDING');

COMMIT;

---

## Conflicting Transactions

### CT1 – Concurrent Wallet Top-Up (Conflicting)

-- Session A
BEGIN;
SELECT wallet_bal FROM info WHERE id = 5 FOR UPDATE;

-- Session B
BEGIN;
SELECT wallet_bal FROM info WHERE id = 5 FOR UPDATE;
-- BLOCKS until Session A commits

-- Session A
UPDATE info
SET wallet_bal = wallet_bal + 500
WHERE id = 5;
COMMIT;

-- Session B (continues after A commits)
UPDATE info
SET wallet_bal = wallet_bal + 300
WHERE id = 5;
COMMIT;

-- Final Result
SELECT wallet_bal FROM info WHERE id = 5;

## Both top-ups apply correctly in sequence. No lost update.

---

### CT2 – Concurrent Wallet Withdrawal (Conflicting)

-- Session A
BEGIN;
SELECT wallet_bal FROM info WHERE id = 5 FOR UPDATE;

-- Session B
BEGIN;
SELECT wallet_bal FROM info WHERE id = 5 FOR UPDATE;
-- BLOCKS until Session A commits

-- Session A
UPDATE info
SET wallet_bal = wallet_bal - 600
WHERE id = 5
AND wallet_bal >= 600;
COMMIT;

-- Session B (continues after A commits)
UPDATE info
SET wallet_bal = wallet_bal - 800
WHERE id = 5
AND wallet_bal >= 800;

-- Check if withdrawal happened
-- If no rows updated → insufficient balance
COMMIT;

## Only one withdrawal succeeds. The second is correctly rejected. No overdraft.

---
