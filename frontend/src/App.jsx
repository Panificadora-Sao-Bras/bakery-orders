import { useEffect, useState } from "react";
import { apiGet, apiPost } from "./api";

const emptyItem = { product_id: "", quantity: 1, unit_price: "" };

export default function App() {
  const today = new Date();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [dashboard, setDashboard] = useState({ total_sales: "0.00", total_open_debt: "0.00" });
  const [financialMonth, setFinancialMonth] = useState(today.getMonth() + 1);
  const [financialYear, setFinancialYear] = useState(today.getFullYear());
  const [financial, setFinancial] = useState({
    total_invoiced: "0.00",
    total_received: "0.00",
    total_outstanding: "0.00"
  });
  const [pendingInvoices, setPendingInvoices] = useState([]);
  const [lastReportGeneratedAt, setLastReportGeneratedAt] = useState(null);
  const [reportScheduleDay, setReportScheduleDay] = useState(15);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [customerForm, setCustomerForm] = useState({ name: "", phone: "", notes: "" });
  const [productForm, setProductForm] = useState({ name: "", price: "" });
  const [orderForm, setOrderForm] = useState({
    customer: "",
    status: "open",
    items_input: [emptyItem]
  });

  async function refresh() {
    const [customerData, productData, orderData, dashboardData] = await Promise.all([
      apiGet("/api/customers/"),
      apiGet("/api/products/"),
      apiGet("/api/orders/"),
      apiGet("/api/dashboard/")
    ]);
    setCustomers(customerData);
    setProducts(productData);
    setOrders(orderData);
    setDashboard(dashboardData);
  }

  async function refreshFinancial(month = financialMonth, year = financialYear) {
    const [revenueData, receivedData, outstandingData, pendingData, monthlyReports] = await Promise.all([
      apiGet(`/api/financial/revenue/?month=${month}&year=${year}`),
      apiGet(`/api/financial/received/?month=${month}&year=${year}`),
      apiGet("/api/financial/outstanding/"),
      apiGet("/api/financial/invoices/pending/"),
      apiGet("/api/financial/monthly-reports/")
    ]);
    setFinancial({
      total_invoiced: revenueData.total_invoiced,
      total_received: receivedData.total_received,
      total_outstanding: outstandingData.total_outstanding
    });
    setPendingInvoices(pendingData);
    setLastReportGeneratedAt(monthlyReports.length ? monthlyReports[0].generated_at : null);
  }

  function toStartOfDay(dateValue) {
    const d = new Date(dateValue);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function getDaysSinceLastReport() {
    if (!lastReportGeneratedAt) {
      return null;
    }
    const currentDay = toStartOfDay(new Date());
    const lastDay = toStartOfDay(lastReportGeneratedAt);
    const diffMs = currentDay - lastDay;
    return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }

  function getDaysUntilNextReport() {
    const now = toStartOfDay(new Date());
    const safeDay = Math.min(Math.max(Number(reportScheduleDay) || 1, 1), 31);
    const thisMonthLastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const thisMonthTarget = new Date(
      now.getFullYear(),
      now.getMonth(),
      Math.min(safeDay, thisMonthLastDay)
    );

    if (now <= thisMonthTarget) {
      return Math.floor((thisMonthTarget - now) / (1000 * 60 * 60 * 24));
    }

    const nextMonthLastDay = new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate();
    const nextMonthTarget = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      Math.min(safeDay, nextMonthLastDay)
    );
    return Math.floor((nextMonthTarget - now) / (1000 * 60 * 60 * 24));
  }

  const daysSinceLastReport = getDaysSinceLastReport();
  const daysUntilNextReport = getDaysUntilNextReport();

  useEffect(() => {
    Promise.all([refresh(), refreshFinancial()]).catch((e) =>
      setError("Failed to load data: " + e.message)
    );
  }, []);

  async function createCustomer(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiPost("/api/customers/", customerForm);
      setCustomerForm({ name: "", phone: "", notes: "" });
      setMessage("Customer created.");
      await refresh();
    } catch (e) {
      setError("Customer error: " + e.message);
    }
  }

  async function createProduct(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await apiPost("/api/products/", productForm);
      setProductForm({ name: "", price: "" });
      setMessage("Product created.");
      await refresh();
    } catch (e) {
      setError("Product error: " + e.message);
    }
  }

  async function createOrder(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      const payload = {
        customer: Number(orderForm.customer),
        status: orderForm.status,
        items_input: orderForm.items_input
          .filter((item) => item.product_id)
          .map((item) => ({
            product_id: Number(item.product_id),
            quantity: Number(item.quantity),
            ...(item.unit_price ? { unit_price: item.unit_price } : {})
          }))
      };
      await apiPost("/api/orders/", payload);
      setOrderForm({ customer: "", status: "open", items_input: [emptyItem] });
      setMessage("Order created.");
      await refresh();
    } catch (e) {
      setError("Order error: " + e.message);
    }
  }

  function updateItem(index, field, value) {
    const updated = [...orderForm.items_input];
    updated[index] = { ...updated[index], [field]: value };
    setOrderForm({ ...orderForm, items_input: updated });
  }

  function addItem() {
    setOrderForm({ ...orderForm, items_input: [...orderForm.items_input, emptyItem] });
  }

  function removeItem(index) {
    const updated = orderForm.items_input.filter((_, i) => i !== index);
    setOrderForm({
      ...orderForm,
      items_input: updated.length ? updated : [emptyItem]
    });
  }

  async function applyFinancialPeriod(event) {
    event.preventDefault();
    setError("");
    try {
      await refreshFinancial(financialMonth, financialYear);
    } catch (e) {
      setError("Financial panel error: " + e.message);
    }
  }

  return (
    <div className="container">
      <h1>Bakery Orders</h1>
      <p className="muted">Fast order entry using your Django API.</p>

      <section className="card">
        <strong>Dashboard</strong>
        <div className="inline">
          <span>Paid Sales: ${dashboard.total_sales}</span>
          <span>Open Debt: ${dashboard.total_open_debt}</span>
        </div>
      </section>

      <section className="card">
        <h2>Fiscal / Simples Nacional</h2>
        <form className="inline form-inline" onSubmit={applyFinancialPeriod}>
          <input
            type="number"
            min="1"
            max="12"
            value={financialMonth}
            onChange={(e) => setFinancialMonth(e.target.value)}
          />
          <input
            type="number"
            min="2000"
            max="2100"
            value={financialYear}
            onChange={(e) => setFinancialYear(e.target.value)}
          />
          <button type="submit">Update period</button>
        </form>
        <div className="inline">
          <span>Invoiced (month): ${financial.total_invoiced}</span>
          <span>Received (month): ${financial.total_received}</span>
          <span>Outstanding (global): ${financial.total_outstanding}</span>
        </div>
        <div className="inline form-inline">
          <input
            type="number"
            min="1"
            max="31"
            value={reportScheduleDay}
            onChange={(e) => setReportScheduleDay(e.target.value)}
          />
          <span className="pill">
            {daysSinceLastReport === null
              ? "Days since last report: no report yet"
              : `Days since last report: ${daysSinceLastReport}`}
          </span>
          <span className="pill">Days until next report: {daysUntilNextReport}</span>
        </div>
        <h3>Pending invoices</h3>
        {pendingInvoices.length ? (
          pendingInvoices.map((invoice) => (
            <div key={invoice.id} className="order">
              <strong>NF {invoice.number}</strong> - {invoice.customer_name} - issued {invoice.issue_date}
              <div className="muted">
                Total: ${invoice.total_amount} | Paid: ${invoice.paid_amount} | Outstanding: ${invoice.outstanding_amount}
              </div>
            </div>
          ))
        ) : (
          <p className="muted">No pending invoices.</p>
        )}
      </section>

      <div className="grid">
        <form className="card" onSubmit={createCustomer}>
          <h2>New Customer</h2>
          <input
            placeholder="Name"
            value={customerForm.name}
            onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
            required
          />
          <input
            placeholder="Phone"
            value={customerForm.phone}
            onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
            required
          />
          <textarea
            placeholder="Notes (optional)"
            value={customerForm.notes}
            onChange={(e) => setCustomerForm({ ...customerForm, notes: e.target.value })}
          />
          <button type="submit">Create Customer</button>
        </form>

        <form className="card" onSubmit={createProduct}>
          <h2>New Product</h2>
          <input
            placeholder="Name"
            value={productForm.name}
            onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
            required
          />
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Price"
            value={productForm.price}
            onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
            required
          />
          <button type="submit">Create Product</button>
        </form>
      </div>

      <form className="card" onSubmit={createOrder}>
        <h2>New Order</h2>
        <select
          value={orderForm.customer}
          onChange={(e) => setOrderForm({ ...orderForm, customer: e.target.value })}
          required
        >
          <option value="">Select customer</option>
          {customers.map((customer) => (
            <option key={customer.id} value={customer.id}>
              {customer.name} ({customer.phone})
            </option>
          ))}
        </select>

        <select
          value={orderForm.status}
          onChange={(e) => setOrderForm({ ...orderForm, status: e.target.value })}
        >
          <option value="open">Open</option>
          <option value="paid">Paid</option>
        </select>

        {orderForm.items_input.map((item, index) => (
          <div key={index} className="row">
            <select
              value={item.product_id}
              onChange={(e) => updateItem(index, "product_id", e.target.value)}
              required
            >
              <option value="">Product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} (${product.price})
                </option>
              ))}
            </select>
            <input
              type="number"
              min="1"
              value={item.quantity}
              onChange={(e) => updateItem(index, "quantity", e.target.value)}
              placeholder="Qty"
              required
            />
            <input
              type="number"
              min="0"
              step="0.01"
              value={item.unit_price}
              onChange={(e) => updateItem(index, "unit_price", e.target.value)}
              placeholder="Unit price (optional)"
            />
            <button type="button" onClick={() => removeItem(index)}>
              Remove
            </button>
          </div>
        ))}

        <div className="inline">
          <button type="button" onClick={addItem}>
            Add Item
          </button>
          <button type="submit">Create Order</button>
        </div>
      </form>

      <section className="card">
        <h2>Recent Orders</h2>
        {orders.map((order) => (
          <div key={order.id} className="order">
            <div>
              <strong>#{order.id}</strong> - {order.status.toUpperCase()} - ${order.total_value}
            </div>
            <div className="muted">
              {order.items.length
                ? order.items.map((item) => `${item.product_name} x${item.quantity}`).join(", ")
                : "No items"}
            </div>
          </div>
        ))}
      </section>

      {message ? <p className="ok">{message}</p> : null}
      {error ? <p className="err">{error}</p> : null}
    </div>
  );
}
