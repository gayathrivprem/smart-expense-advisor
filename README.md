# AI-Based Smart Expense Prediction and Financial Advisor

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/gayathrivprem/smart-expense-advisor?quickstart=1)

> **Run directly in GitHub:** Click **Open in GitHub Codespaces** above (`.devcontainer/devcontainer.json` automatically installs Python/Node dependencies, generates VAPID keys, seeds the demo data, and starts both servers on ports `8000` and `5173`).

A BCA final-year full-stack web application built with **React (Vite + Tailwind CSS + Recharts + Axios)**, **FastAPI + SQLAlchemy + SQLite**, and real **scikit-learn / pandas / numpy** machine learning models.

## Folder Structure
- `backend/` — FastAPI server, SQLite database, JWT + bcrypt auth, ML modules (`ml/`), training dataset (`data/training_expenses.csv`), `setup_admin.py`, `seed.py`, and `requirements.txt`.
- `frontend/` — React (Vite) single-page application with user and admin portals.
- `.env.example` — Environment configuration template (JWT secret, SQLite URL, admin credentials).

---

## Setup Instructions

### 1. Environment Configuration & VAPID Keys (for Web Push)
Copy `.env.example` to `backend/.env` (or `.env` in the root) and generate your Web Push VAPID key pair:
```powershell
copy .env.example backend\.env
cd backend
python generate_vapid.py --write
```
- `generate_vapid.py --write` generates `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` using `py-vapid` and saves them to `backend/.env`. Keep `VAPID_PRIVATE_KEY` secret and never commit `.env`.

### 2. Backend Setup
```powershell
cd backend
pip install -r requirements.txt
python setup_admin.py
python seed.py
```
- `setup_admin.py` creates the single Admin account using `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env` and inserts the 12 default categories.
- `seed.py` creates a clearly labelled demo user (`demo@expensetracker.com` / `Demo@12345`) with **8 months** of sample income, expenses, budgets, unusual spending spikes, recurring expenses, and savings goals.

### 3. Tesseract OCR Setup (Required for Receipt Scan)
Receipt scanning uses `pytesseract` + the open-source **Tesseract OCR** engine:
- **Windows:**
  1. Download the Windows installer from UB-Mannheim Tesseract GitHub releases (`tesseract-ocr-w64-setup-*.exe`).
  2. Install to the default folder `C:\Program Files\Tesseract-OCR\`.
  3. Add `C:\Program Files\Tesseract-OCR` to your System `PATH` (or set `TESSERACT_CMD=C:\Program Files\Tesseract-OCR\tesseract.exe` in `backend/.env`), then restart your terminal.
  4. Verify with `tesseract --version`.
- **macOS:** `brew install tesseract`
- **Ubuntu / Debian:** `sudo apt update && sudo apt install -y tesseract-ocr`

### 4. Frontend Setup
```powershell
cd frontend
npm install
```
*(On Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd install`.)*

---

## Run Commands

Open two terminals:

**Terminal 1 — Backend (http://127.0.0.1:8000):**
```powershell
cd backend
uvicorn main:app --reload --port 8000
```

**Terminal 2 — Frontend (http://localhost:5173):**
```powershell
cd frontend
npm run dev
```
*(Or `npm.cmd run dev` on PowerShell if script execution is restricted.)*

---

## Login Credentials
- **Demo User** (`/login`):
  - Email: `demo@expensetracker.com`
  - Password: `Demo@12345`
- **Admin** (`/admin/login`, created by `setup_admin.py` from `.env`):
  - Email: `admin@expensetracker.com`
  - Password: `Admin@12345`

---

## Database Tables (SQLite)
1. **`users`** — Stores user & admin accounts (`id`, `name`, `email`, `password_hash`, `role`, `is_active`, `created_at`). Passwords are hashed using `bcrypt`.
2. **`categories`** — Stores the 12 default expense categories and any admin-added categories (`id`, `name`, `is_default`, `created_at`).
3. **`incomes`** — Stores user income entries (`id`, `user_id`, `amount`, `source`, `description`, `date`, `created_at`).
4. **`expenses`** — Stores user expenses (`id`, `user_id`, `category_id`, `amount`, `description`, `date`, `client_request_id`, `is_anomaly_reviewed`, `created_at`), with a unique `(user_id, client_request_id)` constraint preventing duplicates during offline sync.
5. **`budgets`** — Stores per-user monthly category spending limits (`id`, `user_id`, `category_id`, `monthly_limit`, `updated_at`).
6. **`savings_goals`** — Stores each user's monthly savings target on the Budget page (`id`, `user_id`, `target_amount`, `updated_at`).
7. **`recurring_expenses`** — Stores recurring monthly templates like Rent, EMI, and Bills (`id`, `user_id`, `category_id`, `amount`, `description`, `day_of_month`, `is_active`, `last_recorded_month`, `created_at`).
8. **`recurring_expense_logs`** — Unique `(recurring_id, month_key)` audit log preventing duplicate auto-entries within the same month.
9. **`financial_goals`** — Stores named savings goals with target amount, saved amount, and deadline (`id`, `user_id`, `name`, `target_amount`, `saved_amount`, `deadline`, `created_at`).
10. **`push_subscriptions`** — Stores per-device Web Push endpoints and encryption keys (`endpoint`, `p256dh`, `auth`, `user_agent`) linked to each user. Expired (`404`/`410`) endpoints are automatically removed.
11. **`notification_preferences`** — Stores per-user push alert toggles (`budget_alerts`, `unusual_alerts`, `bill_due_alerts`, `goal_alerts`, `daily_reminder`, `monthly_summary`), `reminder_time` (`HH:MM`), and `timezone` (default `Asia/Kolkata`).
12. **`sent_notification_logs`** — Unique `(user_id, alert_key)` log guaranteeing scheduled alerts and milestone pushes are never sent twice.

---

## How Each AI / ML & Analytics Feature Works

1. **Smart Expense Categorization & Voice Entry (`backend/ml/categorizer.py`)**
   - Uses a `scikit-learn` `Pipeline` combining `TfidfVectorizer(ngram_range=(1, 2))` and `LogisticRegression`, trained on `backend/data/training_expenses.csv`.
   - Regex and date rules extract the numeric amount (`₹`/`Rs`/`INR`/numbers), date (`today`, `yesterday`, `DD-MM-YYYY`, etc.), and cleaned description from natural-language input like `"Paid 1200 for petrol yesterday"`.
   - Low-confidence predictions default to **`Others`** and ask the user to confirm or select the category. Missing amounts prompt the user before saving.
   - Smart Entry also includes a browser `SpeechRecognition` microphone button (automatically hidden on unsupported browsers).

2. **Expense Prediction (`backend/ml/predictor.py`)**
   - Aggregates expenses into a continuous monthly time series (`YYYY-MM`).
   - **Fewer than 4 months of data:** Uses a simple monthly average and clearly states this on screen.
   - **4 or more months of data:** Performs a time-ordered train/test split using `[month_index, month_number]` features, trains both `LinearRegression` and `RandomForestRegressor`, evaluates **MAE** and **RMSE** on the held-out test months, selects the model with lower RMSE, and refits on full history to forecast next month's total (plus per-category Linear Regression forecasts).

3. **Unusual Spending Detection (`backend/ml/anomaly.py`)**
   - Uses `IsolationForest(contamination=0.1)` with standardized features (`amount`, `category_median_ratio`, `user_z_score`, `day_of_month`).
   - Requires at least 10 expense records; if fewer exist, informs the user instead of flagging false anomalies.

4. **Rule-Based Financial Advisor (`backend/ml/advisor.py`)**
   - Matches questions to financial intents via regex rules and computes every number live from SQLite. Provides general budgeting guidance only (no investment, tax, or legal advice).

5. **Financial Health Score (`backend/ml/health_score.py`)**
   - Scores financial health out of 100 across 4 equal 25-point pillars: **Savings Rate**, **Budget Adherence**, **Spending Stability** (Coefficient of Variation), and **EMI Share of Income**, showing transparent formulas and improvement tips.

6. **CSV Import, Receipt OCR, What-If Simulator, Notifications, Month Comparison & Profile**
   - **CSV Import:** Parses bank/expense CSVs, predicts categories with TF-IDF + Logistic Regression, skips duplicates against existing DB rows and within the file, and saves on confirmation.
   - **Receipt Scan:** Uses `pytesseract` + Pillow to extract total amount, date, and merchant description from bill photos for user confirmation.
   - **What-If Simulator:** Interactive sliders to simulate category spending cuts and instantly preview new monthly and yearly savings.
   - **Notifications:** Live alerts for budgets at 80% and 100%, unreviewed anomalies, upcoming recurring dues, and savings goal progress (shown in-app even if push is blocked).
   - **Month Comparison:** Compares any two selected months side-by-side by category.
   - **Profile:** Edit name, change password, or permanently delete own account.

7. **Progressive Web App (PWA) & Web Push Notifications**
   - **Installable & Responsive:** Uses `vite-plugin-pwa` with PNG app icons (`192x192`, `512x512`, maskable, Apple touch icon), splash overlay, responsive mobile bottom navigation (`320px+`), desktop collapsible sidebar, safe-area inset handling, and numeric mobile keyboards.
   - **Offline Support & Duplicate-Free Sync:** Caches the last loaded API data locally in IndexedDB and queues offline expenses with a unique `client_request_id` UUID. Once online again, queued expenses sync once automatically. Logging out clears cached data and the offline queue.
   - **Background Web Push (`pywebpush` + `APScheduler`):** Uses VAPID keys and a 60-second background scheduler (`scheduler.py`) respecting each user's chosen `timezone` (`Asia/Kolkata` by default) and `reminder_time`. Lock-screen notification text intentionally omits ₹ amounts for privacy, and tapping any notification opens the matching route (`/budgets`, `/anomalies`, `/recurring`, `/goals`, `/smart-entry`, `/reports`).

---

## Installing the App on Your Devices

> **Note:** Outside `localhost`, Service Workers and Web Push notifications require **HTTPS**.

### Android (Chrome or Edge)
1. Open the HTTPS site URL in **Chrome** or **Microsoft Edge**.
2. Tap **Install App** in the top header or in **Settings -> Install App** (or open the browser menu -> **Install app** / **Add to Home screen**).
3. Launch the installed app from your Home Screen and tap **Enable Notifications** on **Notifications** or **Settings**.

### iPhone & iPad (Safari — iOS 16.4+)
1. Open the HTTPS site URL in **Safari** (Apple restricts Web Push on iOS to Home Screen web apps).
2. Tap the **Share** button at the bottom/top of Safari and select **Add to Home Screen** -> **Add**.
3. **Open the app from your Home Screen icon** (not inside Safari tabs).
4. Go to **Settings** (or **Notifications**) inside the installed app and tap **Enable Notifications** when prompted.

### Desktop (Windows / macOS / Linux — Chrome or Edge)
1. Open the site in **Chrome** or **Edge** over HTTPS (or `http://localhost:5173` locally).
2. Click the **Install** icon in the address bar or click **Install App** in the sidebar or **Settings**.

---

## Free 24/7 HTTPS Deployment Guide (From GitHub)

This repository includes deployment configs (`render.yaml`, `frontend/vercel.json`, and `frontend/public/_redirects`) so you can connect **https://github.com/gayathrivprem/smart-expense-advisor** directly to cloud hosting:

1. **Free Database (Recommended for Render Free Tier): Neon or Supabase PostgreSQL**
   - Render's free Web Service resets local disk files on redeploy, so create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) (or attach a paid Render Persistent Disk at `/var/data` with `DATABASE_URL=sqlite:////var/data/expense_tracker.db`).
   - Copy the PostgreSQL connection string (`postgresql://...`).

2. **Backend on Render (Deploy via Included `render.yaml`)**
   - Sign in to [Render](https://render.com) with GitHub and choose **New + -> Blueprint**.
   - Select **`gayathrivprem/smart-expense-advisor`**. Render reads [render.yaml](render.yaml) automatically:
     - **Build Command:** `pip install -r requirements.txt`
     - **Start Command:** `python setup_admin.py && uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1` (`--workers 1` keeps `APScheduler` single-instance so push alerts never duplicate).
   - Fill in the prompted environment variables:
     - `DATABASE_URL`: your Neon/Supabase PostgreSQL URI
     - `ADMIN_PASSWORD`: your admin password
     - `VAPID_PUBLIC_KEY` & `VAPID_PRIVATE_KEY`: generated locally via `python backend/generate_vapid.py --write`
     - `FRONTEND_ORIGINS`: your deployed frontend URL (for example `https://smart-expense-advisor.vercel.app`)
   - *(Optional)* To keep the Render free instance awake for timed push reminders, ping `GET https://<your-render-service>.onrender.com/api/health` every 5 minutes using UptimeRobot or cron-job.org.

3. **Frontend on Vercel / Cloudflare Pages / Netlify (Free HTTPS)**
   - Import **`gayathrivprem/smart-expense-advisor`** on [Vercel](https://vercel.com) or [Cloudflare](https://dash.cloudflare.com).
   - **Root Directory:** `frontend` | **Build Command:** `npm run build` | **Output Directory:** `dist`
   - **Environment Variable:** `VITE_API_URL=https://<your-render-service>.onrender.com/api`
   - SPA route refreshes (`/login`, `/dashboard`, `/settings`) are handled automatically by `frontend/vercel.json` and `frontend/public/_redirects`.
