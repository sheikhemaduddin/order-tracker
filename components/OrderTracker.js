'use client';

import { useState, useEffect, useMemo, useRef } from 'react';

const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const FILTER_OPTIONS = ['all', ...STATUSES];

const EMPTY_FORM = {
  id: '',
  customerName: '',
  item: '',
  quantity: 1,
  amount: '0.00',
  status: 'pending',
  notes: '',
};

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(Number(value || 0));
}

function formatDate(iso) {
  const date = new Date(iso);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function OrderTracker({ initialOrders }) {
  const [orders, setOrders] = useState(initialOrders);
  const [activeStatus, setActiveStatus] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimerRef = useRef(null);

  function showToast(message) {
    setToast(message);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 2600);
  }

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && modalOpen) {
        setModalOpen(false);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen]);

  async function refreshOrders() {
    try {
      const res = await fetch('/api/orders', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load orders');
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      showToast(err.message);
    }
  }

  const stats = useMemo(() => {
    const total = orders.length;
    const active = orders.filter((o) => ['pending', 'processing', 'shipped'].includes(o.status)).length;
    const delivered = orders.filter((o) => o.status === 'delivered').length;
    const revenue = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + Number(o.amount || 0), 0);
    return { total, active, delivered, revenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeStatus !== 'all' && order.status !== activeStatus) return false;
      if (!q) return true;
      return (
        order.id.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.item.toLowerCase().includes(q) ||
        (order.notes && order.notes.toLowerCase().includes(q))
      );
    });
  }, [orders, activeStatus, searchQuery]);

  function openCreateModal() {
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(order) {
    setForm({
      id: order.id,
      customerName: order.customerName,
      item: order.item,
      quantity: order.quantity,
      amount: Number(order.amount).toFixed(2),
      status: order.status,
      notes: order.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    const payload = {
      customerName: form.customerName.trim(),
      item: form.item.trim(),
      quantity: Number(form.quantity),
      amount: Number(form.amount),
      status: form.status,
      notes: form.notes.trim(),
    };

    try {
      const isEdit = Boolean(form.id);
      const res = await fetch(isEdit ? `/api/orders/${encodeURIComponent(form.id)}` : '/api/orders', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save order');
      }

      setModalOpen(false);
      await refreshOrders();
      showToast(isEdit ? `Updated ${data.id}` : `Created ${data.id}`);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusChange(id, newStatus) {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error('Failed to update status');
      await refreshOrders();
      showToast(`${id} marked as ${newStatus}`);
    } catch (err) {
      showToast(err.message);
      await refreshOrders();
    }
  }

  async function handleDelete(id) {
    if (!window.confirm(`Delete order ${id}? This cannot be undone.`)) return;

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete order');
      await refreshOrders();
      showToast(`Deleted ${id}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">O</div>
          <div>
            <h1>Orderly</h1>
            <p className="subtitle">Minimal order tracking with persistent storage</p>
          </div>
        </div>
        <button className="btn btn-primary" type="button" onClick={openCreateModal}>
          <span aria-hidden="true">+</span> New Order
        </button>
      </header>

      <section className="stats-grid" aria-label="Order summary">
        <div className="stat-card">
          <span className="stat-label">Total Orders</span>
          <strong className="stat-value">{stats.total}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active</span>
          <strong className="stat-value">{stats.active}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Delivered</span>
          <strong className="stat-value">{stats.delivered}</strong>
        </div>
        <div className="stat-card">
          <span className="stat-label">Revenue</span>
          <strong className="stat-value">{formatCurrency(stats.revenue)}</strong>
        </div>
      </section>

      <section className="toolbar" aria-label="Filter orders">
        <div className="search-box">
          <svg className="search-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M9 15.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Zm8 1.5-3.6-3.6"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, customer, item, or notes..."
            autoComplete="off"
          />
        </div>

        <div className="filter-pills" role="tablist" aria-label="Filter by status">
          {FILTER_OPTIONS.map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={activeStatus === status}
              className={`pill${activeStatus === status ? ' active' : ''}`}
              onClick={() => setActiveStatus(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <main className="table-card">
        <div className="table-wrapper">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Item</th>
                <th className="num">Qty</th>
                <th className="num">Amount</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <span className="order-id">{order.id}</span>
                  </td>
                  <td>{order.customerName}</td>
                  <td>
                    <div className="item-cell">
                      <span>{order.item}</span>
                      {order.notes ? <span className="item-notes">{order.notes}</span> : null}
                    </div>
                  </td>
                  <td className="num">{order.quantity}</td>
                  <td className="num">{formatCurrency(order.amount)}</td>
                  <td>
                    <select
                      className={`status-select status-${order.status}`}
                      value={order.status}
                      onChange={(e) => handleQuickStatusChange(order.id, e.target.value)}
                      aria-label={`Update status for ${order.id}`}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="muted" suppressHydrationWarning>
                    {formatDate(order.updatedAt)}
                  </td>
                  <td className="actions-col">
                    <button
                      className="row-action"
                      type="button"
                      onClick={() => openEditModal(order)}
                    >
                      Edit
                    </button>
                    <button
                      className="row-action delete"
                      type="button"
                      onClick={() => handleDelete(order.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="empty-state">
            <p className="empty-title">No orders found</p>
            <p className="empty-copy">Create a new order or adjust your search and filters.</p>
          </div>
        ) : null}
      </main>

      {modalOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal">
            <div className="modal-header">
              <h2 id="modalTitle">{form.id ? `Edit ${form.id}` : 'New Order'}</h2>
              <button
                className="icon-btn"
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
              >
                &times;
              </button>
            </div>
            <form className="modal-form" onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="customerName">Customer Name</label>
                <input
                  id="customerName"
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Alex Morgan"
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                />
              </div>

              <div className="field">
                <label htmlFor="item">Item</label>
                <input
                  id="item"
                  type="text"
                  required
                  placeholder="e.g. Wireless Mouse"
                  value={form.item}
                  onChange={(e) => setForm({ ...form, item: e.target.value })}
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="quantity">Quantity</label>
                  <input
                    id="quantity"
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="amount">Amount ($)</label>
                  <input
                    id="amount"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="status">Status</label>
                <select
                  id="status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label htmlFor="notes">
                  Notes <span className="optional">(optional)</span>
                </label>
                <textarea
                  id="notes"
                  rows="2"
                  placeholder="Delivery instructions or internal notes..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>

              {formError ? <p className="form-error">{formError}</p> : null}

              <div className="modal-actions">
                <button
                  className="btn btn-ghost"
                  type="button"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button className="btn btn-primary" type="submit" disabled={saving}>
                  {saving ? 'Saving...' : form.id ? 'Update Order' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
