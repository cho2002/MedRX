-- =====================
-- MedRx Database Setup
-- =====================

-- =======SCHEMA =======

CREATE TABLE IF NOT EXISTS info (
                                    id SERIAL PRIMARY KEY,
                                    name VARCHAR(100) NOT NULL,
    phone VARCHAR(15) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin','customer','doctor','supplier','deli_agent')),
    wallet_bal NUMERIC(12,2) DEFAULT 0,
    address TEXT,
    dob DATE,
    gender VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

CREATE TABLE IF NOT EXISTS admin (
                                     info_id INTEGER PRIMARY KEY REFERENCES info(id) ON DELETE CASCADE,
    department VARCHAR(100)
    );

CREATE TABLE IF NOT EXISTS customer (
                                        info_id INTEGER PRIMARY KEY REFERENCES info(id) ON DELETE CASCADE,
    loyalty_points INTEGER DEFAULT 0
    );

CREATE TABLE IF NOT EXISTS doctor (
                                      info_id INTEGER PRIMARY KEY REFERENCES info(id) ON DELETE CASCADE,
    license_number VARCHAR(50) UNIQUE NOT NULL,
    specialization VARCHAR(100)
    );

CREATE TABLE IF NOT EXISTS supplier (
                                        info_id INTEGER PRIMARY KEY REFERENCES info(id) ON DELETE CASCADE,
    company_name VARCHAR(100) NOT NULL,
    tax_id VARCHAR(50) UNIQUE NOT NULL
    );

CREATE TABLE IF NOT EXISTS deli_agent (
                                          info_id INTEGER PRIMARY KEY REFERENCES info(id) ON DELETE CASCADE,
    vehicle_plate_number VARCHAR(20),
    current_status VARCHAR(20) DEFAULT 'AVAILABLE'
    CHECK (current_status IN ('AVAILABLE','BUSY'))
    );

CREATE TABLE IF NOT EXISTS category (
                                        c_id SERIAL PRIMARY KEY,
                                        c_name VARCHAR(100) UNIQUE NOT NULL
    );

CREATE TABLE IF NOT EXISTS inventory (
                                         inventory_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                                         name VARCHAR(150) NOT NULL,
    mfg DATE NOT NULL,
    expiry DATE NOT NULL,
    pre_required BOOLEAN DEFAULT FALSE,
    retail NUMERIC(10,2) NOT NULL CHECK (retail >= 0),
    wholesale NUMERIC(10,2) NOT NULL CHECK (wholesale >= 0),
    quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    c_id INTEGER NOT NULL REFERENCES category(c_id),
    supplier_id INTEGER NOT NULL REFERENCES supplier(info_id)
    );


CREATE TABLE IF NOT EXISTS orders (
                                      order_id SERIAL PRIMARY KEY,
                                      customer_id INTEGER NOT NULL REFERENCES customer(info_id),
    status VARCHAR(20) DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','APPROVED','DELIVERED','RETURNED','CANCELLED')),
    payment_mode VARCHAR(10) NOT NULL CHECK (payment_mode IN ('COD','ONLINE')),
    total_amt NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_by INTEGER REFERENCES info(id),
    review_remarks TEXT,
    reviewed_at TIMESTAMP
    );

CREATE TABLE IF NOT EXISTS order_item (
                                          order_id INTEGER REFERENCES orders(order_id) ON DELETE CASCADE,
    inventory_id INTEGER REFERENCES inventory(inventory_id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (order_id, inventory_id)
    );

CREATE TABLE IF NOT EXISTS delivery_assignment (
                                                   order_id INTEGER PRIMARY KEY REFERENCES orders(order_id) ON DELETE CASCADE,
    agent_id INTEGER REFERENCES deli_agent(info_id),
    status VARCHAR(25) DEFAULT 'ASSIGNED'
    CHECK (status IN ('ASSIGNED','OUT_FOR_DELIVERY','DELIVERED','FAILED')),
    attempts INTEGER DEFAULT 0,
    earning NUMERIC(10,2) DEFAULT 70
    );

CREATE TABLE IF NOT EXISTS order_resolution (
                                                order_id INTEGER REFERENCES orders(order_id) ON DELETE CASCADE,
    resolution_no INTEGER,
    resolution_type VARCHAR(20)
    CHECK (resolution_type IN ('RETURN','REFUND','COMPLAINT','PRESCRIPTION')),
    description TEXT,
    status VARCHAR(20) DEFAULT 'PENDING'
    CHECK (status IN ('PENDING','APPROVED','REJECTED')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (order_id, resolution_no)
    );

-- ==================== TRIGGERS ====================

-- Prevent negative stock
CREATE OR REPLACE FUNCTION fn_prevent_negative_stock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.quantity < 0 THEN
        RAISE EXCEPTION 'Stock cannot go negative for inventory_id %', NEW.inventory_id;
END IF;
RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_negative_stock ON inventory;

CREATE TRIGGER trg_prevent_negative_stock
    BEFORE UPDATE ON inventory
    FOR EACH ROW
    WHEN (NEW.quantity < 0)
    EXECUTE FUNCTION fn_prevent_negative_stock();


-- Award loyalty points on delivery
CREATE OR REPLACE FUNCTION fn_award_loyalty_points()
RETURNS TRIGGER AS $$
DECLARE pts INTEGER;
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

DROP TRIGGER IF EXISTS trg_award_loyalty ON orders;

CREATE TRIGGER trg_award_loyalty
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION fn_award_loyalty_points();

-- ==================== YOUR DATA ====================

-- INFO
INSERT INTO info
(name, phone, email, password, role, wallet_bal, address, dob, gender)
VALUES
    ('Shubham','9315997679','darkstormshubham@gmail.com','2222','admin',0,'Delhi','2004-10-11','Male'),
    ('Cho','8130180766','cho24165@iiitd.ac.in','2222','customer',0,'Delhi','2002-01-28','Female'),
    ('Thura','9953852832','thura234@gmail.com','2222','doctor',0,'Yangon','1996-03-15','Male'),
    ('HsuMyat','9789678689','hsu234@gmail.com','2222','admin',0,'Yangon','2002-07-30','Female'),
    ('Aqua','9876543213','aqua34@gmail.com','2222','supplier',0,'Yangon','2002-02-17','Female'),
    ('Kyaw','9876543214','kyaw234@gmail.com','2222','deli_agent',0,'Yangon','2000-06-10','Male'),
    ('Hiten','9000000010','hiten@gmail.com','2222','doctor',0,'Delhi','1980-06-10','Male'),
    ('Aman','9000000001','aman@gmail.com','2222','customer',100,'Delhi','2001-05-12','Male'),
    ('Riya','9000000002','riya@gmail.com','2222','customer',50,'Delhi','2002-03-22','Female'),
    ('Neha','9000000003','neha@gmail.com','2222','customer',80,'Noida','2000-11-02','Female'),
    ('Rahul','9000000004','rahul@gmail.com','2222','customer',120,'Gurgaon','1999-07-19','Male'),
    ('Pooja','9000000005','pooja@gmail.com','2222','customer',60,'Delhi','2001-01-10','Female'),
    ('Karan','9000000006','karan@gmail.com','2222','customer',90,'Noida','1998-08-25','Male'),
    ('Simran','9000000007','simran@gmail.com','2222','customer',40,'Delhi','2003-04-14','Female'),
    ('Arjun','9000000008','arjun@gmail.com','2222','customer',110,'Faridabad','2000-09-09','Male'),
    ('Meera','9000000009','meera@gmail.com','2222','customer',70,'Delhi','2002-12-01','Female'),
    ('SupplyOne','9000000012','supply1@gmail.com','2222','supplier',0,'Delhi','1990-01-01','Male'),
    ('HealthSource','9000000013','healthsource@gmail.com','2222','supplier',0,'Mumbai','1988-04-04','Female'),
    ('Tenzin','9000000014','admina@gmail.com','2222','admin',0,'Delhi','1995-05-05','Male'),
    ('Anshul','9000000015','adminb@gmail.com','2222','admin',0,'Delhi','1994-03-03','Male'),
    ('Anna','9000000016','adminc@gmail.com','2222','admin',0,'Delhi','1996-06-06','Male'),
    ('David','9000000017','del1@gmail.com','2222','deli_agent',0,'Delhi','1997-07-07','Male'),
    ('John','9000000018','del2@gmail.com','2222','deli_agent',0,'Noida','1998-08-08','Male'),
    ('Alvis','9000000019','del3@gmail.com','2222','deli_agent',0,'Gurgaon','1999-09-09','Male');

-- ROLE TABLES
INSERT INTO customer VALUES
                         (2,120),(8,50),(9,40),(10,30),(11,60),(12,20),(13,45),(14,35),(15,55),(16,25);

INSERT INTO doctor VALUES
                       (3,'SAMA12345','General Medicine'),
                       (7,'DOC67890','Oncology');

INSERT INTO admin VALUES
                      (1,'System'),(4,'Operations'),(19,'Inventory'),(20,'Orders'),(21,'Support');

INSERT INTO supplier VALUES
                         (5,'Medicare Pvt Ltd','GSTIN12345'),
                         (17,'LifeCare Pharma','GSTIN67890'),
                         (18,'Wellness Distributors','GSTIN54321');

INSERT INTO deli_agent VALUES
                           (6,'YG8CAF1234','AVAILABLE'),
                           (22,'DL10AB1111','AVAILABLE'),
                           (23,'DL10AB2222','AVAILABLE'),
                           (24,'DL10AB3333','AVAILABLE');

-- CATEGORY
INSERT INTO category (c_name) VALUES
                                  ('Pain Relief'),('Antibiotics'),('Vitamins'),
                                  ('Cancer Medicines'),('Stomach Care'),
                                  ('Hepatitis Treatment'),('Immunosuppressants');

-- INVENTORY
INSERT INTO inventory
(name, c_id, supplier_id, pre_required, mfg, expiry, retail, wholesale, quantity)
VALUES
    ('Paracetamol 500mg',1,5,FALSE,'2026-01-01','2028-01-01',30,20,200),
    ('Ibuprofen 400mg',1,5,FALSE,'2026-01-01','2028-01-01',50,35,300),
    ('Aspirin 75mg',1,18,FALSE,'2026-01-01','2028-01-01',25,18,400),
    ('Amoxicillin 250mg',2,5,TRUE,'2026-02-01','2028-12-01',90,70,100),
    ('Azithromycin 500mg',2,17,TRUE,'2026-02-15','2028-02-15',150,120,200),
    ('Ciprofloxacin 500mg',2,18,TRUE,'2026-03-01','2028-03-01',160,130,180),
    ('Vitamin C Tablets',3,5,FALSE,'2025-12-30','2028-01-01',40,30,150),
    ('Vitamin B12 Capsules',3,17,FALSE,'2025-12-01','2028-12-01',120,90,200),
    ('Cisplatin Injection',4,17,TRUE,'2025-10-01','2027-10-01',1500,1200,50),
    ('Cyclophosphamide',4,18,TRUE,'2025-09-01','2027-09-01',3200,2900,40),
    ('Pantoprazole 40mg',5,18,FALSE,'2026-01-05','2028-01-05',85,60,200),
    ('Omeprazole 20mg',5,5,FALSE,'2026-01-05','2028-01-05',60,50,250),
    ('Tenofovir Tablets',6,17,TRUE,'2025-09-01','2027-09-01',1300,1100,40),
    ('Lamivudine Tablets',6,18,TRUE,'2025-09-15','2027-09-15',2200,2000,45),
    ('Tacrolimus Capsules 2mg',7,17,TRUE,'2025-07-01','2027-07-01',520,480,30),
    ('Cyclosporine Capsules',7,18,TRUE,'2025-06-15','2027-06-15',3900,3600,35),
    ('Mycophenolate Mofetil 500mg',7,5,TRUE,'2025-08-10','2027-08-10',560,520,25);