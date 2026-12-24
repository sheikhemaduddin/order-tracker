const API_URL = '/api/orders';
const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

let allOrders = [];
let activeStatus = 'all';
let searchQuery = '';
let toastTimer = null;

// DOM elements
const ordersBody = document.getElementById('ordersBody');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const filterPills = document.querySelectorAll('.pill');

const statTotal = document.getElementById('statTotal');
const statActive = document.getElementById('statActive');
const statDelivered = document.getElementById('statDelivered');
const statRevenue = document.getElementById('statRevenue');

const orderModal = document.getElementById('orderModal');
const modalTitle = document.getElementById('modalTitle');
const orderForm = document.getElementById('orderForm');
const orderIdInput = document.getElementById('orderId');
const customerNameInput = document.getElementById('customerName');
const itemInput = document.getElementById('item');
const quantityInput = document.getElementById('quantity');
const amountInput = document.getElementById('amount');
const statusInput = document.getElementById('status');
const notesInput = document.getElementById('notes');
const formError = document.getElementById('formError');
const submitBtn = document.getElementById('submitBtn');
const toastEl = document.getElementById('toast');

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

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 2600);
}

async function fetchOrders() {
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error('Failed to load orders');
    allOrders = await res.json();
    renderStats();
    renderTable();
  } catch (err) {
    showToast(err.message);
  }
}

function renderStats() {
  const total = allOrders.length;
  const active = allOrders.filter((o) => ['pending', 'processing', 'shipped'].includes(o.status)).length;
  const delivered = allOrders.filter((o) => o.status === 'delivered').length;
  const revenue = allOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);

  statTotal.textContent = total;
  statActive.textContent = active;
  statDelivered.textContent = delivered;
  statRevenue.textContent = formatCurrency(revenue);
}

function getFilteredOrders() {
  return allOrders.filter((order) => {
    const matchesStatus = activeStatus === 'all' || order.status === activeStatus;
    if (!matchesStatus) return false;

    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      order.id.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.item.toLowerCase().includes(q) ||
      (order.notes && order.notes.toLowerCase().includes(q))
    );
  });
}

function renderTable() {
  const filtered = getFilteredOrders();

  if (filtered.length === 0) {
    ordersBody.innerHTML = '';
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  ordersBody.innerHTML = filtered
    .map((order) => {
      const options = STATUSES.map(
        (s) => `<option value="${s}" ${s === order.status ? 'selected' : ''}>${s}</option>`
      ).join('');

      return `
        <tr>
          <td><span class="order-id">${escapeHtml(order.id)}</span></td>
          <td>${escapeHtml(order.customerName)}</td>
          <td>
            <div class="item-cell">
              <span>${escapeHtml(order.item)}</span>
              ${order.notes ? `<span class="item-notes">${escapeHtml(order.notes)}</span>` : ''}
            </div>
          </td>
          <td class="num">${order.quantity}</td>
          <td class="num">${formatCurrency(order.amount)}</td>
          <td>
            <select
              class="status-select status-${order.status}"
              data-action="status"
              data-id="${escapeHtml(order.id)}"
              aria-label="Update status for ${escapeHtml(order.id)}"
            >
              ${options}
            </select>
          </td>
          <td class="muted">${formatDate(order.updatedAt)}</td>
          <td class="actions-col">
            <button class="row-action" data-action="edit" data-id="${escapeHtml(order.id)}" type="button">Edit</button>
            <button class="row-action delete" data-action="delete" data-id="${escapeHtml(order.id)}" type="button">Delete</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

function openModal(order = null) {
  formError.classList.add('hidden');
  formError.textContent = '';

  if (order) {
    modalTitle.textContent = `Edit ${order.id}`;
    submitBtn.textContent = 'Update Order';
    orderIdInput.value = order.id;
    customerNameInput.value = order.customerName;
    itemInput.value = order.item;
    quantityInput.value = order.quantity;
    amountInput.value = Number(order.amount).toFixed(2);
    statusInput.value = order.status;
    notesInput.value = order.notes || '';
  } else {
    modalTitle.textContent = 'New Order';
    submitBtn.textContent = 'Create Order';
    orderForm.reset();
    orderIdInput.value = '';
    quantityInput.value = 1;
    amountInput.value = '0.00';
    statusInput.value = 'pending';
  }

  orderModal.classList.remove('hidden');
  customerNameInput.focus();
}

function closeModal() {
  orderModal.classList.add('hidden');
}

async function handleFormSubmit(e) {
  e.preventDefault();
  formError.classList.add('hidden');

  const id = orderIdInput.value;
  const payload = {
    customerName: customerNameInput.value.trim(),
    item: itemInput.value.trim(),
    quantity: Number(quantityInput.value),
    amount: Number(amountInput.value),
    status: statusInput.value,
    notes: notesInput.value.trim(),
  };

  try {
    const res = await fetch(id ? `${API_URL}/${encodeURIComponent(id)}` : API_URL, {
      method: id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save order');
    }

    closeModal();
    await fetchOrders();
    showToast(id ? `Updated ${data.id}` : `Created ${data.id}`);
  } catch (err) {
    formError.textContent = err.message;
    formError.classList.remove('hidden');
  }
}

async function handleQuickStatusChange(id, newStatus) {
  try {
    const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) throw new Error('Failed to update status');
    await fetchOrders();
    showToast(`${id} marked as ${newStatus}`);
  } catch (err) {
    showToast(err.message);
    await fetchOrders();
  }
}

async function handleDelete(id) {
  if (!confirm(`Delete order ${id}? This cannot be undone.`)) return;

  try {
    const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete order');
    await fetchOrders();
    showToast(`Deleted ${id}`);
  } catch (err) {
    showToast(err.message);
  }
}

// Event Listeners
document.getElementById('newOrderBtn').addEventListener('click', () => openModal());
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('cancelModalBtn').addEventListener('click', closeModal);

orderModal.addEventListener('click', (e) => {
  if (e.target === orderModal) closeModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !orderModal.classList.contains('hidden')) {
    closeModal();
  }
});

orderForm.addEventListener('submit', handleFormSubmit);

searchInput.addEventListener('input', (e) => {
  searchQuery = e.target.value.trim();
  renderTable();
});

filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    filterPills.forEach((p) => {
      p.classList.remove('active');
      p.setAttribute('aria-selected', 'false');
    });
    pill.classList.add('active');
    pill.setAttribute('aria-selected', 'true');
    activeStatus = pill.dataset.status;
    renderTable();
  });
});

ordersBody.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const { action, id } = btn.dataset;

  if (action === 'edit') {
    const order = allOrders.find((o) => o.id === id);
    if (order) openModal(order);
  } else if (action === 'delete') {
    handleDelete(id);
  }
});

ordersBody.addEventListener('change', (e) => {
  const select = e.target.closest('select[data-action="status"]');
  if (!select) return;
  handleQuickStatusChange(select.dataset.id, select.value);
});

// Initial load
fetchOrders();
