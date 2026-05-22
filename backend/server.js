require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const pool = new Pool({
    user:     process.env.DB_USER     || 'postgres',
    host:     process.env.DB_HOST     || 'localhost',
    database: process.env.DB_NAME     || 'details',
    password: process.env.DB_PASSWORD || '2002',
    port:     Number(process.env.DB_PORT) || 5432,
});

pool.connect(err => {
    if (err) console.error('❌ DB error:', err.message);
    else {
        console.log('✅ PostgreSQL connected');
        initDB();
    }
});

// ==================== TRIGGERS ====================

async function initDB() {
    try {
        // TRIGGER 1: Prevent inventory quantity from going negative
        await pool.query(`
            CREATE OR REPLACE FUNCTION fn_prevent_negative_stock()
            RETURNS TRIGGER AS $$
            BEGIN
                IF NEW.quantity < 0 THEN
                    RAISE EXCEPTION 'Stock cannot go negative for inventory_id %', NEW.inventory_id;
                END IF;
                RETURN NEW;
            END;
            $$ LANGUAGE plpgsql;
        `);
        await pool.query(`DROP TRIGGER IF EXISTS trg_prevent_negative_stock ON inventory;`);
        await pool.query(`
            CREATE TRIGGER trg_prevent_negative_stock
            BEFORE UPDATE ON inventory
            FOR EACH ROW
            WHEN (NEW.quantity < 0)
            EXECUTE FUNCTION fn_prevent_negative_stock();
        `);

        // TRIGGER 2: Auto-award loyalty points to customer on delivery
        await pool.query(`
            CREATE OR REPLACE FUNCTION fn_award_loyalty_points()
            RETURNS TRIGGER AS $$
            DECLARE
                pts INTEGER;
            BEGIN
                IF NEW.status = 'DELIVERED' AND OLD.status <> 'DELIVERED' THEN
                    pts := FLOOR(NEW.total_amt / 100);
                    IF pts > 0 THEN
                        UPDATE customer
                        SET loyalty_points = loyalty_points + pts
                        WHERE info_id = NEW.customer_id;
                    END IF;
                END IF;
                RETURN NEW;
            END;
            $$ LANGUAGE plpgsql;
        `);
        await pool.query(`DROP TRIGGER IF EXISTS trg_award_loyalty ON orders;`);
        await pool.query(`
            CREATE TRIGGER trg_award_loyalty
            AFTER UPDATE ON orders
            FOR EACH ROW
            EXECUTE FUNCTION fn_award_loyalty_points();
        `);

        console.log('✅ Triggers initialized');
    } catch (err) {
        console.error('Trigger init error:', err.message);
    }
}

// ==================== MIDDLEWARE ====================

function requireRole(...roles) {
    return (req, res, next) => {
        const role = (req.headers['x-user-role'] || '').toUpperCase();
        if (!roles.includes(role)) return res.status(403).json({ error: 'Forbidden' });
        next();
    };
}

// ==================== USERS ====================

app.get('/api/users', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT id, name, role, email, phone, wallet_bal, address, dob, gender, created_at
            FROM info ORDER BY role, name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/users/:id', async (req, res) => {
    try {
        const r = await pool.query(
            `SELECT id, name, role, email, phone, wallet_bal, address, dob, gender FROM info WHERE id=$1`,
            [req.params.id]
        );
        if (!r.rows.length) return res.status(404).json({ error: 'User not found' });
        res.json(r.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/customers', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.id, i.name, i.email, i.phone, i.wallet_bal, c.loyalty_points
            FROM info i JOIN customer c ON i.id = c.info_id ORDER BY i.name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/suppliers', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.id, i.name, s.company_name, s.tax_id, i.wallet_bal
            FROM info i JOIN supplier s ON i.id = s.info_id ORDER BY s.company_name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/agents', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.id, i.name, d.vehicle_plate_number, d.current_status, i.wallet_bal
            FROM info i JOIN deli_agent d ON i.id = d.info_id ORDER BY i.name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/doctors', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.id, i.name, d.license_number, d.specialization
            FROM info i JOIN doctor d ON i.id = d.info_id ORDER BY i.name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const r = await pool.query(
            `SELECT id, name, role, email, phone, wallet_bal, address, dob, gender
             FROM info WHERE email=$1 AND password=$2`, [email, password]);
        if (!r.rows.length) return res.status(401).json({ error: 'Invalid credentials' });
        const user = r.rows[0];
        if (user.role === 'customer') {
            const lp = await pool.query(`SELECT loyalty_points FROM customer WHERE info_id=$1`, [user.id]);
            user.loyalty_points = lp.rows.length ? lp.rows[0].loyalty_points : 0;
        }
        res.json(user);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/register', async (req, res) => {
    try {
        const { name, phone, email, password } = req.body;
        if (!name || !phone || !email || !password)
            return res.status(400).json({ error: 'All fields are required' });
        const existing = await pool.query(
            'SELECT id FROM info WHERE email=$1 OR phone=$2', [email, phone]
        );
        if (existing.rows.length)
            return res.status(409).json({ error: 'Email or phone already registered' });
        const r = await pool.query(
            `INSERT INTO info (name, phone, email, password, role, wallet_bal)
             VALUES ($1, $2, $3, $4, 'customer', 0)
             RETURNING id, name, role, email, phone, wallet_bal`,
            [name, phone, email, password]
        );
        const user = r.rows[0];
        await pool.query('INSERT INTO customer (info_id, loyalty_points) VALUES ($1, 0)', [user.id]);
        user.loyalty_points = 0;
        res.json(user);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== ADMIN: ADD USER BY ROLE ====================

app.post('/api/admin/add-user', requireRole('ADMIN'), async (req, res) => {
    const client = await pool.connect();
    try {
        const { name, phone, email, password, role, address, dob, gender,
                // role-specific fields
                department,           // admin
                license_number, specialization, // doctor
                company_name, tax_id, // supplier
                vehicle_plate_number  // deli_agent
              } = req.body;

        const validRoles = ['admin', 'customer', 'doctor', 'supplier', 'deli_agent'];
        if (!name || !phone || !email || !password || !role)
            return res.status(400).json({ error: 'name, phone, email, password, role are required' });
        if (!validRoles.includes(role))
            return res.status(400).json({ error: 'Invalid role. Must be one of: ' + validRoles.join(', ') });

        const existing = await client.query(
            'SELECT id FROM info WHERE email=$1 OR phone=$2', [email, phone]);
        if (existing.rows.length)
            return res.status(409).json({ error: 'Email or phone already registered' });

        await client.query('BEGIN');

        const infoRes = await client.query(
            `INSERT INTO info (name, phone, email, password, role, wallet_bal, address, dob, gender)
             VALUES ($1,$2,$3,$4,$5,0,$6,$7,$8) RETURNING *`,
            [name, phone, email, password, role, address || null, dob || null, gender || null]);
        const newUser = infoRes.rows[0];
        const uid = newUser.id;

        // Insert into role-specific table
        if (role === 'admin') {
            await client.query(
                `INSERT INTO admin (info_id, department) VALUES ($1,$2)`, [uid, department || 'General']);
        } else if (role === 'customer') {
            await client.query(
                `INSERT INTO customer (info_id, loyalty_points) VALUES ($1, 0)`, [uid]);
        } else if (role === 'doctor') {
            if (!license_number) throw new Error('license_number is required for doctor');
            await client.query(
                `INSERT INTO doctor (info_id, license_number, specialization) VALUES ($1,$2,$3)`,
                [uid, license_number, specialization || null]);
        } else if (role === 'supplier') {
            if (!company_name || !tax_id) throw new Error('company_name and tax_id are required for supplier');
            await client.query(
                `INSERT INTO supplier (info_id, company_name, tax_id) VALUES ($1,$2,$3)`,
                [uid, company_name, tax_id]);
        } else if (role === 'deli_agent') {
            await client.query(
                `INSERT INTO deli_agent (info_id, vehicle_plate_number, current_status) VALUES ($1,$2,'AVAILABLE')`,
                [uid, vehicle_plate_number || null]);
        }

        await client.query('COMMIT');
        res.json({ message: 'User created successfully', user: newUser });
    } catch (e) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: e.message });
    } finally { client.release(); }
});

app.get('/api/customer/:id/loyalty-points', async (req, res) => {
    try {
        const r = await pool.query(
            `SELECT loyalty_points FROM customer WHERE info_id=$1`,
            [req.params.id]
        );
        res.json({
            loyalty_points: r.rows.length
                ? r.rows[0].loyalty_points
                : 0
        });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});
// ==================== CATEGORIES ====================

app.get('/api/categories', async (req, res) => {
    try {
        const r = await pool.query(`SELECT * FROM category ORDER BY c_name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== INVENTORY ====================

app.get('/api/inventory', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.*, c.c_name AS category_name, s.company_name AS supplier_name
            FROM inventory i
                     JOIN category c ON i.c_id = c.c_id
                     JOIN supplier s ON i.supplier_id = s.info_id
            ORDER BY c.c_name, i.name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/inventory/available', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.inventory_id, i.name, c.c_name AS category, i.retail,
                   i.wholesale, i.quantity, i.expiry, i.pre_required
            FROM inventory i JOIN category c ON i.c_id = c.c_id
            WHERE i.expiry > CURRENT_DATE AND i.quantity > 0
            ORDER BY c.c_name, i.name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/inventory/prescription', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT inventory_id, name, retail FROM inventory
            WHERE pre_required=TRUE AND expiry>CURRENT_DATE AND quantity>0 ORDER BY name`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/inventory/reorder', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT inv.inventory_id, inv.name AS medicine_name, c.c_name AS category,
                   s.company_name AS supplier, inv.quantity AS current_stock,
                   inv.wholesale, (50-inv.quantity) AS reorder_quantity
            FROM inventory inv
                     JOIN category c ON inv.c_id=c.c_id
                     JOIN supplier s ON inv.supplier_id=s.info_id
            WHERE inv.quantity<50 ORDER BY inv.quantity ASC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/inventory/promo', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT name, retail, ROUND(retail*0.8,2) AS promo_price, expiry
            FROM inventory
            WHERE expiry<=CURRENT_DATE+INTERVAL '3 months' AND expiry>CURRENT_DATE
            ORDER BY expiry ASC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/inventory/:id/restock', async (req, res) => {
    try {
        const { quantity, supplier_id } = req.body;
        if (!quantity || quantity <= 0) return res.status(400).json({ error: 'Invalid quantity' });
        const r = await pool.query(
            `UPDATE inventory SET quantity=quantity+$1
             WHERE inventory_id=$2 AND supplier_id=$3 RETURNING *`,
            [quantity, req.params.id, supplier_id]);
        if (!r.rows.length) return res.status(404).json({ error: 'Item not found or not yours' });
        res.json(r.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== ORDERS ====================

app.get('/api/orders', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT o.*, i.name AS customer_name
            FROM orders o JOIN info i ON o.customer_id=i.id
            ORDER BY o.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/pending', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT o.*, i.name AS customer_name FROM orders o JOIN info i ON o.customer_id=i.id
            WHERE o.status='PENDING' ORDER BY o.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/delivered', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT o.*, i.name AS customer_name FROM orders o JOIN info i ON o.customer_id=i.id
            WHERE o.status='DELIVERED' ORDER BY o.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/prescription-pending', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT DISTINCT o.order_id, i.name AS customer_name, o.created_at,
                            o.total_amt, o.payment_mode,
                            (SELECT description FROM order_resolution r2
                             WHERE r2.order_id=o.order_id AND r2.resolution_type='PRESCRIPTION'
                                                  LIMIT 1) AS prescription_url
            FROM orders o
                JOIN order_item oi ON o.order_id=oi.order_id
                JOIN inventory inv ON oi.inventory_id=inv.inventory_id
                JOIN info i ON o.customer_id=i.id
            WHERE inv.pre_required=TRUE AND o.status='PENDING'
            ORDER BY o.created_at`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/prescriptions/customer/:customerId', async (req, res) => {
    try {
        const r = await pool.query(`
                    SELECT DISTINCT o.order_id, o.customer_id, o.status AS order_status, o.created_at,
                                    or2.description AS prescription_url,
                                    or2.status AS prescription_status,
                                    or2.resolution_no
                    FROM orders o
                             JOIN order_item oi ON o.order_id=oi.order_id
                             JOIN inventory inv ON oi.inventory_id=inv.inventory_id
                             LEFT JOIN order_resolution or2 ON o.order_id=or2.order_id AND or2.resolution_type='PRESCRIPTION'
                    WHERE inv.pre_required=TRUE AND o.customer_id=$1
                    ORDER BY o.created_at DESC`,
            [req.params.customerId]);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/prescription', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT DISTINCT o.order_id, i.name AS customer_name, o.status, o.created_at, o.total_amt
            FROM orders o
                     JOIN order_item oi ON o.order_id=oi.order_id
                     JOIN inventory inv ON oi.inventory_id=inv.inventory_id
                     JOIN info i ON o.customer_id=i.id
            WHERE inv.pre_required=TRUE ORDER BY o.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/by-customer/:customerId', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT o.*, i.name AS customer_name,
                   cr.status AS complaint_status, cr.resolution_type AS complaint_type
            FROM orders o 
            JOIN info i ON o.customer_id=i.id
            LEFT JOIN order_resolution cr ON o.order_id=cr.order_id AND cr.resolution_type='COMPLAINT'
            WHERE o.customer_id=$1 ORDER BY o.created_at DESC`, [req.params.customerId]);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/:orderId/items', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT oi.order_id, oi.inventory_id, oi.quantity,
                   inv.name, inv.retail, inv.wholesale, inv.pre_required, c.c_name AS category
            FROM order_item oi
                     JOIN inventory inv ON oi.inventory_id=inv.inventory_id
                     JOIN category c ON inv.c_id=c.c_id
            WHERE oi.order_id=$1`, [req.params.orderId]);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/orders/count-by-customer', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT i.id, i.name, COUNT(o.order_id) AS total_orders
            FROM orders o JOIN info i ON o.customer_id=i.id
            GROUP BY i.id, i.name ORDER BY total_orders DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ========== TRANSACTION 1 (FIXED): Place Order ==========
app.post('/api/orders', async (req, res) => {
    const client = await pool.connect();
    try {
        const { customer_id, payment_mode, total_amt, items, prescription_url, use_loyalty_points, use_wallet } = req.body;
        if (!Array.isArray(items) || !items.length)
            return res.status(400).json({ error: 'Order items are required' });

        await client.query('BEGIN');

        let requiresRx = false;
        let computedTotal = 0;
        for (const item of items) {
            const inv = await client.query(
                `SELECT * FROM inventory WHERE inventory_id=$1 FOR UPDATE`, [item.inventory_id]);
            if (!inv.rows.length) throw new Error(`Medicine ${item.inventory_id} not found`);
            const batch = inv.rows[0];
            if (new Date(batch.expiry) <= new Date()) throw new Error(`Medicine ${item.inventory_id} expired`);
            if (Number(batch.quantity) < Number(item.quantity)) throw new Error(`Insufficient stock for ${item.inventory_id}`);
            if (batch.pre_required) requiresRx = true;
            // Apply wholesale price if quantity > 10, else retail
            const unitPrice = Number(item.quantity) > 10 ? Number(batch.wholesale) : Number(batch.retail);
            item._unit_price = unitPrice;
            computedTotal += unitPrice * Number(item.quantity);
        }

        const custCheck = await client.query(`SELECT id FROM info WHERE id=$1 FOR UPDATE`, [customer_id]);
        if (!custCheck.rows.length) throw new Error('Customer not found');

        let loyaltyDiscount = 0, pointsUsed = 0;
        if (use_loyalty_points && use_loyalty_points > 0) {
            const cust = await client.query(
                `SELECT loyalty_points FROM customer WHERE info_id=$1 FOR UPDATE`, [customer_id]);
            if (cust.rows.length) {
                const available = cust.rows[0].loyalty_points;
                const maxDiscount = Math.floor(total_amt * 0.5);
                pointsUsed = Math.min(use_loyalty_points, available, maxDiscount);
                loyaltyDiscount = pointsUsed;
                if (pointsUsed > 0) {
                    await client.query(
                        `UPDATE customer SET loyalty_points=loyalty_points-$1 WHERE info_id=$2`,
                        [pointsUsed, customer_id]);
                }
            }
        }

        let walletUsed = 0;
        if (use_wallet && use_wallet > 0) {
            const walletRow = await client.query(
                `SELECT wallet_bal FROM info WHERE id=$1 FOR UPDATE`, [customer_id]);
            if (walletRow.rows.length) {
                const bal = Number(walletRow.rows[0].wallet_bal);
                const remaining = total_amt - loyaltyDiscount;
                walletUsed = Math.min(use_wallet, bal, remaining);
                if (walletUsed > 0) {
                    await client.query(
                        `UPDATE info SET wallet_bal=wallet_bal-$1 WHERE id=$2`,
                        [walletUsed, customer_id]);
                }
            }
        }

        // Use server-computed total (wholesale if qty>10, else retail) minus discounts
        const baseTotal = computedTotal;
        let loyaltyDiscount2 = 0, walletUsed2 = 0;
        // recalc discounts against correct base
        const maxLoyDis = Math.floor(baseTotal * 0.5);
        loyaltyDiscount2 = Math.min(loyaltyDiscount, maxLoyDis);
        walletUsed2 = Math.min(walletUsed, Math.max(0, baseTotal - loyaltyDiscount2));
        const finalTotal = Math.max(0, baseTotal - loyaltyDiscount2 - walletUsed2);

        const order = (await client.query(
            `INSERT INTO orders (customer_id, status, payment_mode, total_amt)
             VALUES ($1,'PENDING',$2,$3) RETURNING *`,
            [customer_id, payment_mode, finalTotal])).rows[0];

        // Lock the order row for subsequent resolution insert
        await client.query(`SELECT 1 FROM orders WHERE order_id=$1 FOR UPDATE`, [order.order_id]);

        for (const item of items) {
            await client.query(
                `INSERT INTO order_item (order_id, inventory_id, quantity) VALUES ($1,$2,$3)`,
                [order.order_id, item.inventory_id, item.quantity]);
            await client.query(
                `UPDATE inventory SET quantity=quantity-$1 WHERE inventory_id=$2`,
                [item.quantity, item.inventory_id]);
        }
        if (prescription_url) {
            const existing = await client.query(
                `SELECT 1 FROM order_resolution WHERE order_id=$1`,
                [order.order_id]
            );

            if (existing.rows.length === 0) {
                await client.query(
                    `INSERT INTO order_resolution 
             (order_id, resolution_no, resolution_type, description, status)
             VALUES ($1, 1, 'PRESCRIPTION', $2, 'PENDING')`,
                    [order.order_id, prescription_url]
                );
            }
        }
        await client.query('COMMIT');
        res.json({ ...order, loyalty_discount: loyaltyDiscount, wallet_used: walletUsed, points_used: pointsUsed });
    } catch (e) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: e.message });
    } finally { client.release(); }
});

// ========== TRANSACTION 2: Refund Order ==========
app.post('/api/orders/:id/refund', requireRole('ADMIN'), async (req, res) => {
    const client = await pool.connect();
try {
    const orderId = req.params.id;
    const { refund_amount, reason } = req.body;

    const refund = Number(refund_amount);
    if (isNaN(refund) || refund <= 0) {
        throw new Error('Invalid refund amount');
    }

    await client.query('BEGIN');

    // 🔒 Lock order
    const orderRes = await client.query(
        `SELECT * FROM orders WHERE order_id=$1 FOR UPDATE`,
        [orderId]
    );

    if (!orderRes.rows.length) {
        throw new Error('Order not found');
    }

    if (orderRes.rows[0].status !== 'DELIVERED') {
        throw new Error('Only delivered orders can be refunded');
    }

    //  CHECK: only one resolution allowed
    const existing = await client.query(
        `SELECT 1 FROM order_resolution WHERE order_id=$1`,
        [orderId]
    );

    if (existing.rows.length > 0) {
        throw new Error('Resolution already exists for this order');
    }

    // INSERT SINGLE RESOLUTION (always 1)
    await client.query(
        `INSERT INTO order_resolution
    (order_id, resolution_no, resolution_type, description, status)
    VALUES ($1, 1, 'REFUND', $2, 'APPROVED')`,
        [orderId, reason || 'Refund processed']
    );

    // 🔁 Update order status
    await client.query(
        `UPDATE orders SET status='RETURNED' WHERE order_id=$1`,
        [orderId]
    );

    // Refund to wallet
    await client.query(
        `UPDATE info
    SET wallet_bal = wallet_bal + $1
    WHERE id = (SELECT customer_id FROM orders WHERE order_id=$2)`,
        [refund, orderId]
    );

    // Restore inventory
    await client.query(
        `UPDATE inventory
    SET quantity = inventory.quantity + oi.quantity
    FROM order_item oi
    WHERE inventory.inventory_id = oi.inventory_id
    AND oi.order_id = $1`,
        [orderId]
    );

    await client.query('COMMIT');

    res.json({
        order_id: orderId,
        status: 'RETURNED',
        refund_amount: refund
    });

} catch (e) {
    await client.query('ROLLBACK');
    res.status(400).json({ error: e.message });
} finally {
    client.release();
}
});


// ========== TRANSACTION 3: Assign Delivery ==========
app.post('/api/deliveries/assign', async (req, res) => {
    const client = await pool.connect();
    try {
        const { order_id, agent_id } = req.body;
        await client.query('BEGIN');

        const existing = await client.query(
            `SELECT * FROM delivery_assignment WHERE order_id=$1`,
            [order_id]
        );

        if (existing.rows.length) {
            throw new Error('Order already assigned');
        }

        const result = await client.query(`
            INSERT INTO delivery_assignment (order_id, agent_id, status, attempts, earning)
            VALUES ($1,$2,'ASSIGNED',0,70)
                RETURNING *`, [order_id, agent_id]);

        await client.query(
            `UPDATE deli_agent SET current_status='BUSY' WHERE info_id=$1`,
            [agent_id]
        );

        await client.query('COMMIT');
        res.json(result.rows[0]);

    } catch (e) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: e.message });
    } finally {
        client.release();
    }
});

// ========== TRANSACTION 4: Doctor Review ==========
app.patch('/api/orders/:id/doctor-review', async (req, res) => {
    const client = await pool.connect();
    console.log("HEADERS:", req.headers);
    console.log("RAW BODY:", req.body);

    try {
        let { action, doctor_id, remarks } = req.body;
        action = String(action || '').trim().toUpperCase();
        const orderId = req.params.id;

        // 🔥 normalize action
        action = action?.toUpperCase();

        await client.query('BEGIN');

        if (action === 'APPROVED') {

            const r = await client.query(
                `UPDATE orders
                 SET status='APPROVED',
                     reviewed_by=$2,
                     review_remarks=$3,
                     reviewed_at=NOW()
                 WHERE order_id=$1 AND status='PENDING'
                     RETURNING *`,
                [orderId, doctor_id, remarks || null]
            );

            if (!r.rows.length) {
                await client.query('ROLLBACK');
                return res.status(404).json({ error: 'Order not found or not pending' });
            }
            await client.query(
                `UPDATE order_resolution SET status='APPROVED' 
                WHERE order_id=$1 AND resolution_type='PRESCRIPTION'`,
                [orderId]
            );

            await client.query('COMMIT');

            return res.json({
                message: 'Order approved',
                order: r.rows[0]
            });

        } else if (action === 'REJECTED') {

            const r = await client.query(
                `UPDATE orders
                 SET status='CANCELLED',
                     reviewed_by=$2,
                     review_remarks=$3,
                     reviewed_at=NOW()
                 WHERE order_id=$1 AND status='PENDING'
                     RETURNING *`,
                [orderId, doctor_id, remarks || null]
            );

            if (!r.rows.length) {
                await client.query('ROLLBACK');
                return res.status(404).json({ error: 'Order not found or not pending' });
            }

            // 🔥 restore inventory
            await client.query(`
                UPDATE inventory
                SET quantity = inventory.quantity + oi.quantity
                    FROM order_item oi
                WHERE inventory.inventory_id = oi.inventory_id
                  AND oi.order_id = $1
            `, [orderId]);

            await client.query(
                `UPDATE order_resolution 
         SET status='CANCELLED' 
         WHERE order_id=$1 AND resolution_type='PRESCRIPTION'`,
                [orderId]
            );

            await client.query('COMMIT');

            return res.json({
                message: 'Order rejected, stock restored',
                order: r.rows[0]
            });

        } else {
            await client.query('ROLLBACK');
            return res.status(400).json({ error: 'Invalid action' });
        }

    } catch (e) {
        await client.query('ROLLBACK');
        return res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
});

// ========== TRANSACTION 5: Wallet Top-Up ==========
app.post('/api/wallet/topup', async (req, res) => {
    const client = await pool.connect();
    try {
        const { user_id, amount, method } = req.body;
        if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });
        if (!['UPI', 'CARD'].includes(method)) return res.status(400).json({ error: 'Invalid method' });

        await client.query('BEGIN');
        const check = await client.query(
            `SELECT wallet_bal, role FROM info WHERE id=$1 FOR UPDATE`, [user_id]);
        if (!check.rows.length) throw new Error('User not found');
        if (check.rows[0].role !== 'customer') throw new Error('Only customers can top up');

        const r = await client.query(
            `UPDATE info SET wallet_bal=wallet_bal+$1 WHERE id=$2 RETURNING wallet_bal`,
            [amount, user_id]);
        await client.query('COMMIT');
        res.json({ message: `₹${amount} added via ${method}`, wallet_bal: r.rows[0].wallet_bal });
    } catch (e) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: e.message });
    } finally { client.release(); }
});

// ========== TRANSACTION 6: Wallet Withdrawal ==========
app.post('/api/wallet/withdraw', async (req, res) => {
    const client = await pool.connect();
    try {
        const { user_id, amount, method } = req.body;
        if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid amount' });
        if (!['UPI', 'CARD'].includes(method)) return res.status(400).json({ error: 'Invalid method' });

        await client.query('BEGIN');
        const check = await client.query(
            `SELECT wallet_bal, role FROM info WHERE id=$1 FOR UPDATE`, [user_id]);
        if (!check.rows.length) throw new Error('User not found');
        const { wallet_bal, role } = check.rows[0];
        if (!['supplier', 'deli_agent'].includes(role)) throw new Error('Only suppliers and agents can withdraw');
        if (Number(wallet_bal) < amount) throw new Error(`Insufficient balance. Available: ₹${Number(wallet_bal).toFixed(2)}`);

        const r = await client.query(
            `UPDATE info SET wallet_bal=wallet_bal-$1 WHERE id=$2 RETURNING wallet_bal`,
            [amount, user_id]);
        await client.query('COMMIT');
        res.json({ message: `₹${amount} withdrawal via ${method}`, wallet_bal: r.rows[0].wallet_bal });
    } catch (e) {
        await client.query('ROLLBACK');
        res.status(400).json({ error: e.message });
    } finally { client.release(); }
});


// ========== TRANSACTION 7: Update Delivery Status ==========
app.patch('/api/deliveries/:orderId/status', async (req, res) => {
    const client = await pool.connect();

    try {
        const orderId   = req.params.orderId;
        const cleanStatus = req.body.status?.toString().trim().toUpperCase();

        await client.query('BEGIN');

        // 1️⃣ Fetch + LOCK current assignment row
        const check = await client.query(
            `SELECT * FROM delivery_assignment WHERE order_id=$1 FOR UPDATE`,
            [orderId]
        );
        if (!check.rows.length) throw new Error('Delivery not assigned');

        const assignment = check.rows[0];

        // 2️⃣ Block updates on already-terminal statuses
        if (['DELIVERED', 'RETURNED'].includes(assignment.status)) {
            throw new Error('Delivery already completed or permanently failed');
        }

        // 3️⃣ Compute new attempts & final status
        let finalAttempts = Number(assignment.attempts) || 0;
        let finalStatus   = cleanStatus;

        if (cleanStatus === 'FAILED') {
            finalAttempts += 1;
            // Only truly "FAILED" on 3rd attempt; before that it's REATTEMPT
            finalStatus = finalAttempts >= 3 ? 'FAILED' : 'OUT_FOR_DELIVERY';
        }

        // 4️⃣ Persist delivery_assignment row
        const result = await client.query(
            `UPDATE delivery_assignment
             SET status=$1, attempts=$2
             WHERE order_id=$3
                 RETURNING *`,
            [finalStatus, finalAttempts, orderId]
        );

        // ===== DELIVERED =====
        if (finalStatus === 'DELIVERED') {
            await client.query(
                `UPDATE orders SET status='DELIVERED' WHERE order_id=$1`, [orderId]);

            // Credit delivery agent ₹70
            await client.query(
                `UPDATE info SET wallet_bal = wallet_bal + 70 WHERE id=$1`,
                [assignment.agent_id]);

            // ✅ Credit each supplier their 95% wholesale earnings for this order
            await client.query(`
                UPDATE info
                SET wallet_bal = wallet_bal + supplier_earnings.earned
                    FROM (
                    SELECT inv.supplier_id,
                           ROUND(SUM(oi.quantity * inv.wholesale * 0.95), 2) AS earned
                    FROM order_item oi
                    JOIN inventory inv ON inv.inventory_id = oi.inventory_id
                    WHERE oi.order_id = $1
                    GROUP BY inv.supplier_id
                    ) AS supplier_earnings
                WHERE info.id = supplier_earnings.supplier_id
            `, [orderId]);

            // ✅ Free agent → admin can assign them to a new order
            await client.query(
                `UPDATE deli_agent SET current_status='AVAILABLE' WHERE info_id=$1`,
                [assignment.agent_id]);

            console.log(`✅ Order ${orderId} DELIVERED → Supplier wallets credited, Agent ${assignment.agent_id} AVAILABLE`);
        }

        // ===== PERMANENTLY FAILED after 3rd attempt =====
        if (finalStatus === 'FAILED' && finalAttempts >= 3) {
            await client.query(
                `UPDATE orders SET status='RETURNED' WHERE order_id=$1`, [orderId]);

            // Restore inventory
            await client.query(`
                UPDATE inventory
                SET quantity = inventory.quantity + oi.quantity
                    FROM order_item oi
                WHERE inventory.inventory_id = oi.inventory_id
                  AND oi.order_id = $1`, [orderId]);

            // ✅ Free agent → admin can assign them to a new order
            await client.query(
                `UPDATE deli_agent SET current_status='AVAILABLE' WHERE info_id=$1`,
                [assignment.agent_id]);

            console.log(`✅ Order ${orderId} failed 3× → RETURNED + stock restored + Agent ${assignment.agent_id} AVAILABLE`);
        }

        // ===== REATTEMPT (1st or 2nd failure — agent stays BUSY) =====
        if (finalStatus === 'OUT_FOR_DELIVERY' && cleanStatus === 'FAILED') {
            console.log(`⚠️  Order ${orderId} attempt ${finalAttempts}/3 failed → OUT_FOR_DELIVERY, agent stays BUSY`);
        }

        await client.query('COMMIT');
        res.json({
            ...result.rows[0],
            message:
                finalStatus === 'DELIVERED' ? 'Delivered. Agent is now available.' :
                    finalStatus === 'FAILED'    ? '3 attempts failed. Stock restored. Agent is now available.' :
                        `Attempt ${finalAttempts}/3 failed. Agent must reattempt.`
        });

    } catch (e) {
        await client.query('ROLLBACK');
        console.error('❌ Delivery status error:', e.message);
        res.status(400).json({ error: e.message });
    } finally {
        client.release();
    }
});

// ========== TRANSACTION 8: Submit Complaint ==========
app.post('/api/complaints', async (req, res) => {
    const client = await pool.connect();
    try {
        const { order_id, complaint_type, description } = req.body;

        await client.query('BEGIN');

        // CHECK: only DELIVERED orders can be complained about
        const orderCheck = await client.query(
            `SELECT status FROM orders WHERE order_id=$1`, [order_id]);
        if (!orderCheck.rows.length) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Order not found' });
        }

        // CHECK if a COMPLAINT resolution already exists for this order
        const existing = await client.query(
            `SELECT status, resolution_type FROM order_resolution
             WHERE order_id=$1 AND resolution_type='COMPLAINT'`,
            [order_id]
        );

        if (existing.rows.length > 0) {
            const existingStatus = existing.rows[0].status;
            if (existingStatus === 'APPROVED' || existingStatus === 'REJECTED') {
                await client.query('ROLLBACK');
                return res.status(400).json({
                    error: `Complaint already ${existingStatus.toLowerCase()} by admin. No further complaint can be submitted for this order.`
                });
            }
            // Still pending — don't allow duplicate
            await client.query('ROLLBACK');
            return res.status(400).json({
                error: 'A complaint is already pending for this order. Please wait for admin resolution.'
            });
        }

        // Get next resolution_no for this order
        const resNoRow = await client.query(
            `SELECT COALESCE(MAX(resolution_no), 0) + 1 AS next_no FROM order_resolution WHERE order_id=$1`,
            [order_id]);
        const resNo = resNoRow.rows[0].next_no;

        const r = await client.query(
            `INSERT INTO order_resolution
                 (order_id, resolution_no, resolution_type, description, status)
             VALUES ($1, $2, 'COMPLAINT', $3, 'PENDING')
                 RETURNING *`,
            [order_id, resNo, description]
        );

        await client.query('COMMIT');
        res.json(r.rows[0]);

    } catch (e) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: e.message });
    } finally {
        client.release();
    }
});
// ==================== ORDER STATUS (simple) ====================

app.patch('/api/orders/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        const allowed = ['PENDING', 'APPROVED', 'DELIVERED', 'RETURNED', 'CANCELLED'];
        if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
        const r = await pool.query(
            `UPDATE orders SET status=$1 WHERE order_id=$2 RETURNING *`, [status, req.params.id]);
        res.json(r.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/orders/:id/approve', requireRole('ADMIN', 'DOCTOR'), async (req, res) => {
    try {
        const presc = await pool.query(
            `SELECT * FROM order_resolution WHERE order_id=$1 AND resolution_type='PRESCRIPTION'
             ORDER BY resolution_no DESC LIMIT 1`, [req.params.id]);
        if (presc.rows.length && presc.rows[0].status !== 'APPROVED')
            return res.status(400).json({ error: 'Prescription not yet approved' });
        const r = await pool.query(
            `UPDATE orders SET status='APPROVED' WHERE order_id=$1 AND status='PENDING' RETURNING *`,
            [req.params.id]);
        if (!r.rows.length) return res.status(404).json({ error: 'Order not found or cannot approve' });
        res.json(r.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== PRESCRIPTIONS ====================

app.get('/api/prescriptions', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT DISTINCT o.order_id AS id, o.customer_id, o.status, o.created_at, i.name AS customer_name
            FROM orders o JOIN order_item oi ON o.order_id=oi.order_id
                          JOIN inventory inv ON oi.inventory_id=inv.inventory_id
                          JOIN info i ON o.customer_id=i.id
            WHERE inv.pre_required=TRUE ORDER BY o.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/prescriptions/:orderId/review', async (req, res) => {
    try {
        const { doctor_id, status, remarks } = req.body;
        const newStatus = status === 'APPROVED' ? 'APPROVED' : 'CANCELLED';
        const r = await pool.query(
            `UPDATE orders SET status=$1 WHERE order_id=$2 RETURNING *`,
            [newStatus, req.params.orderId]);
        res.json({ ...r.rows[0], remarks, doctor_id });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== DELIVERIES ====================

app.get('/api/deliveries', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT da.order_id, da.agent_id, da.status AS delivery_status,
                   da.attempts, da.earning, i.name AS agent_name,
                   o.customer_id, c.name AS customer_name, o.status AS order_status, o.total_amt
            FROM delivery_assignment da
                     JOIN orders o ON da.order_id=o.order_id
                     JOIN info c ON o.customer_id=c.id
                     LEFT JOIN info i ON da.agent_id=i.id
            ORDER BY da.order_id DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/deliveries/active', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT da.*, i.name AS agent_name, c.name AS customer_name
            FROM delivery_assignment da JOIN orders o ON da.order_id=o.order_id
                                        JOIN info c ON o.customer_id=c.id LEFT JOIN info i ON da.agent_id=i.id
            WHERE da.status IN ('ASSIGNED','OUT_FOR_DELIVERY')`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/deliveries/failed', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT da.*, i.name AS agent_name FROM delivery_assignment da
                                                       LEFT JOIN info i ON da.agent_id=i.id
            WHERE da.attempts>=3 OR da.status='FAILED'`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== RESOLUTIONS ====================

app.get('/api/resolutions', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT r.*, i.name AS customer_name FROM order_resolution r
            JOIN orders o ON r.order_id=o.order_id JOIN info i ON o.customer_id=i.id
            ORDER BY r.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/resolutions/pending', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT r.*, i.name AS customer_name FROM order_resolution r
            JOIN orders o ON r.order_id=o.order_id JOIN info i ON o.customer_id=i.id
            WHERE r.status='PENDING' ORDER BY r.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/resolutions/refunds', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT r.*, i.name AS customer_name FROM order_resolution r
            JOIN orders o ON r.order_id=o.order_id JOIN info i ON o.customer_id=i.id
            WHERE r.resolution_type='REFUND' ORDER BY r.created_at DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/resolutions', async (req, res) => {
    const client = await pool.connect();
    try {
        const { order_id, resolution_type, description } = req.body;
        await client.query('BEGIN');

    // Check if resolution already exists
    const existing = await client.query(
    `SELECT 1 FROM order_resolution WHERE order_id=$1`,
        [order_id]
    );

    if (existing.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
            error: 'Resolution already exists for this order'
        });
    }

    // Insert ONLY ONE resolution (resolution_no = 1)
    const r = await client.query(
        `INSERT INTO order_resolution
    (order_id, resolution_no, resolution_type, description, status)
    VALUES ($1, 1, $2, $3, 'PENDING')
    RETURNING *`,
        [order_id, resolution_type, description]
    );

    await client.query('COMMIT');

    res.json(r.rows[0]);

} catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
} finally {
    client.release();
}

});

app.patch('/api/resolutions/:orderId/:resolutionNo/status', async (req, res) => {
    try {
        const r = await pool.query(
            `UPDATE order_resolution SET status=$1 WHERE order_id=$2 AND resolution_no=$3 RETURNING *`,
            [req.body.status, req.params.orderId, req.params.resolutionNo]);
        res.json(r.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== ANALYTICS ====================

app.get('/api/analytics/supplier-earnings', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT s.company_name, i.name AS supplier_name,
                   ROUND(SUM(oi.quantity*inv.wholesale*0.95),2) AS supplier_earning,
                   COUNT(DISTINCT o.order_id) AS orders_count
            FROM supplier s JOIN info i ON s.info_id=i.id
                            JOIN inventory inv ON s.info_id=inv.supplier_id
                            JOIN order_item oi ON inv.inventory_id=oi.inventory_id
                            JOIN orders o ON o.order_id=oi.order_id
            WHERE o.status='DELIVERED'
            GROUP BY s.info_id, s.company_name, i.name ORDER BY supplier_earning DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/analytics/best-selling', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT inv.name, inv.inventory_id, SUM(oi.quantity) AS total_sold, c.c_name AS category
            FROM order_item oi JOIN inventory inv ON oi.inventory_id=inv.inventory_id
                               JOIN category c ON inv.c_id=c.c_id JOIN orders o ON oi.order_id=o.order_id
            WHERE o.status='DELIVERED'
            GROUP BY inv.inventory_id, inv.name, c.c_name ORDER BY total_sold DESC LIMIT 10`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/analytics/monthly-revenue', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT DATE_TRUNC('month', o.created_at) AS sales_month,
                   COUNT(DISTINCT o.order_id) AS total_orders, SUM(o.total_amt) AS total_revenue
            FROM orders o WHERE o.status='DELIVERED'
                            AND NOT EXISTS (SELECT 1 FROM order_resolution r WHERE r.order_id=o.order_id AND r.resolution_type='RETURN')
            GROUP BY DATE_TRUNC('month', o.created_at) ORDER BY sales_month DESC`);
        res.json(r.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/analytics/reports', async (req, res) => {
    try {
        const [monthly, best, suppliers] = await Promise.all([
            pool.query(`SELECT DATE_TRUNC('month',o.created_at) AS sales_month, COUNT(DISTINCT o.order_id) AS total_orders, SUM(o.total_amt) AS total_revenue FROM orders o WHERE o.status='DELIVERED' GROUP BY 1 ORDER BY 1 DESC`),
            pool.query(`SELECT inv.name, SUM(oi.quantity) AS total_sold FROM order_item oi JOIN inventory inv ON oi.inventory_id=inv.inventory_id JOIN orders o ON oi.order_id=o.order_id WHERE o.status='DELIVERED' GROUP BY inv.inventory_id, inv.name ORDER BY total_sold DESC LIMIT 5`),
            pool.query(`SELECT s.company_name, ROUND(SUM(oi.quantity*inv.wholesale*0.95),2) AS earning FROM supplier s JOIN inventory inv ON s.info_id=inv.supplier_id JOIN order_item oi ON inv.inventory_id=oi.inventory_id JOIN orders o ON o.order_id=oi.order_id WHERE o.status='DELIVERED' GROUP BY s.company_name`)
        ]);
        res.json({ monthly_revenue: monthly.rows, best_selling: best.rows, supplier_earnings: suppliers.rows });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/analytics/settlements', async (req, res) => {
    try {
        const r = await pool.query(`
            SELECT 
                s.company_name, 
                i.name AS supplier_name,

                -- 🔥 Wallet = Net Settlement
                ROUND(SUM(oi.quantity * inv.wholesale * 0.95), 2) AS wallet_bal,

                ROUND(SUM(oi.quantity * inv.wholesale * 0.95), 2) AS total_earned,

                COUNT(DISTINCT o.order_id) AS total_orders

            FROM supplier s
            JOIN info i ON s.info_id = i.id
            JOIN inventory inv ON s.info_id = inv.supplier_id
            JOIN order_item oi ON inv.inventory_id = oi.inventory_id
            JOIN orders o ON o.order_id = oi.order_id

            WHERE o.status = 'DELIVERED'

            GROUP BY s.info_id, s.company_name, i.name
        `);

        res.json(r.rows);

    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ==================== DASHBOARD ====================

app.get('/api/dashboard/stats', async (req, res) => {
    try {
        const [orders, revenue, inv, low] = await Promise.all([
            pool.query(`SELECT status, COUNT(*) AS count FROM orders GROUP BY status`),
            pool.query(`SELECT SUM(total_amt) AS total FROM orders WHERE status='DELIVERED'`),
            pool.query(`SELECT COUNT(*) AS total FROM inventory WHERE expiry>CURRENT_DATE AND quantity>0`),
            pool.query(`SELECT COUNT(*) AS low_stock FROM inventory WHERE quantity<50`)
        ]);
        res.json({
            orders: orders.rows,
            total_revenue: revenue.rows[0].total || 0,
            inventory: { total: parseInt(inv.rows[0].total), low_stock: parseInt(low.rows[0].low_stock) }
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==================== START ====================

const PORT = process.env.PORT || 3001;
app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 MedRx API running on http://localhost:${PORT}`);
    console.log(`📱 Device access: http://<YOUR_IP>:${PORT}`);
    console.log(`   Find IP: ipconfig (Windows) | ifconfig (Mac/Linux)\n`);
});