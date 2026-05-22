# MedRx – Retail & Wholesale Digital Pharmacy System

A full-stack pharmacy management app built with **React Native (Expo)** + **Node.js** + **PostgreSQL**.

---

## Project Structure

```
MedRx_Fixed/
├── backend/               ← Express + PostgreSQL API
│   ├── server.js
│   ├── schema.sql         ← Run this first to set up DB
│   ├── package.json
│   └── .env               ← DB credentials go here
├── medrx/                 ← React Native (Expo) app
│   ├── app/               ← Screens (Expo Router)
│   │   ├── (tabs)/        ← Role dashboards
│   │   └── *.tsx          ← Feature pages
│   ├── context/           ← React context providers
│   ├── service/api.ts     ← All API calls
│   ├── app.json
│   ├── package.json
│   └── tsconfig.json
├── TRANSACTIONS.md        ← Task 6 transactions document
└── README.md
```

---

## Prerequisites

| Tool | Version | Download |
|------|---------|----------|
| Node.js | ≥ 18 | https://nodejs.org |
| PostgreSQL | ≥ 14 | https://www.postgresql.org/download |
| Expo CLI | latest | `npm install -g expo-cli` |
| Expo Go app | latest | Play Store / App Store |

---

## Step 1 – Database Setup

1. Open **pgAdmin** (or `psql`) and create a database named `details`:
   ```sql
   CREATE DATABASE details;
   ```

2. Run the schema + seed file:
   ```bash
   psql -U postgres -d details -f backend/schema.sql
   ```
   This creates all tables, triggers, and inserts sample data.

---

## Step 2 – Backend Setup

```bash
cd backend
npm install
```

Edit `.env` if your PostgreSQL credentials differ:
```
DB_USER=postgres
DB_HOST=localhost
DB_NAME=details
DB_PASSWORD=your_password
DB_PORT=5432
PORT=3001
```

Start the server:
```bash
npm start
# or for auto-reload during development:
npm run dev
```

You should see:
```
✅ PostgreSQL connected
✅ Triggers initialized
🚀 MedRx API running on http://localhost:3001
```

---

## Step 3 – Find Your Machine's IP Address

The Expo app on your phone needs to reach the backend over your local network.

**Windows:**
```
ipconfig
```
Look for **IPv4 Address** under your Wi-Fi adapter (e.g. `192.168.1.105`).

**Mac / Linux:**
```
ifconfig | grep inet
```

---

## Step 4 – Update API Base URL

Open `medrx/service/api.ts` and replace the IP on line 2:

```ts
const BASE_URL = "http://YOUR_IP_HERE:3001/api";
// Example:
const BASE_URL = "http://192.168.1.105:3001/api";
```

Also open `medrx/app/WalletsPage.tsx` and update the same IP on line 12:
```ts
const BASE = 'http://YOUR_IP_HERE:3001/api';
```

---

## Step 5 – Frontend Setup

```bash
cd medrx
npm install
npx expo start
```

Scan the QR code with the **Expo Go** app on your phone.  
Make sure your phone and laptop are on the **same Wi-Fi network**.

---

## Common Issues

**"Cannot connect to server"**
- Check the IP in `api.ts` and `WalletsPage.tsx` matches your machine's IP
- Ensure phone and laptop are on the same Wi-Fi
- Confirm backend is running (`npm start`)

**"DB connection failed"**
- Verify PostgreSQL is running
- Check credentials in `backend/.env`
- Confirm database `details` exists

**"relation does not exist"**
- Re-run `schema.sql` against the correct database
