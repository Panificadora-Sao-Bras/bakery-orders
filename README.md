# Bakery Orders (Django)

Simple full-stack-ready backend for managing a small bakery's orders.

## Features

- Customer management (name, phone, notes)
- Product management (name, price)
- Orders with multiple items (product, quantity, unit price)
- Order statuses: `open` and `paid`
- Automatic order total calculation
- Customer debt tracking (sum of open orders)
- Fully configured Django admin with order item inline editing
- Basic REST API with dashboard totals endpoint

## Setup

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

## Database choice

By default, SQLite is used for development.

To use PostgreSQL, set:

```bash
export USE_SQLITE=False
export POSTGRES_DB=bakery
export POSTGRES_USER=postgres
export POSTGRES_PASSWORD=postgres
export POSTGRES_HOST=localhost
export POSTGRES_PORT=5432
```

## Admin

- `/admin/`
- Create orders and order items directly from order form
- Order `total_value` is computed automatically
- Customer debt appears in customer list

## Frontend (Vite + React)

Frontend source is in `frontend/`.

Run it in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

Notes:

- Vite dev server proxies `/api` to Django at `http://127.0.0.1:8000`
- Keep Django running on port `8000` while using the frontend
- The root backend URL (`/`) now returns API/server info JSON

## API

Base path: `/api/`

- `GET/POST /api/customers/`
- `GET/POST /api/products/`
- `GET/POST /api/orders/`
- `GET /api/dashboard/` -> total paid sales and total open debt

### Creating an order with items

```json
{
  "customer": 1,
  "status": "open",
  "items_input": [
    { "product_id": 1, "quantity": 2 },
    { "product_id": 2, "quantity": 1, "unit_price": "7.50" }
  ]
}
```

## Financial module (Simples Nacional support)

Financial endpoints are under `/api/financial/`.

- `GET/POST /api/financial/invoices/`
- `GET/POST /api/financial/payments/`
- `GET /api/financial/revenue/?month=4&year=2026`
- `GET /api/financial/received/?month=4&year=2026`
- `GET /api/financial/outstanding/`
- `GET /api/financial/invoices/pending/`
- `GET /api/financial/monthly-reports/`
- `POST /api/financial/monthly-reports/generate/?month=4&year=2026`

Rules implemented:

- Revenue uses invoice issue date and only `issued` invoices
- Payments can be partial and multiple per invoice
- Outstanding amount = total invoiced (issued) - total received

### Scheduled snapshot job (cron-friendly)

Run manually:

```bash
python manage.py generate_monthly_financial_report --month 4 --year 2026
```

Example cron on day 15 at 22:00:

```cron
0 22 15 * * cd /home/elsie/PycharmProjects/bakery_orders && /usr/bin/python3 manage.py generate_monthly_financial_report
```
