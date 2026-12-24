const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'orders.json');

const VALID_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Ensure persistent storage exists and seed initial data if empty
function initStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    const now = new Date();
    const seedOrders = [
      {
        id: 'ORD-1001',
        customerName: 'Amina Tariq',
        item: 'Mechanical Keyboard — Tactile',
        quantity: 1,
        amount: 149.0,
        status: 'delivered',
        notes: 'Leave at front desk',
        createdAt: new Date(now - 1000 * 60 * 60 * 72).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 60 * 24).toISOString(),
      },
      {
        id: 'ORD-1002',
        customerName: 'Daniel Park',
        item: 'USB-C 100W GaN Charger',
        quantity: 2,
        amount: 89.5,
        status: 'shipped',
        notes: 'Express shipping',
        createdAt: new Date(now - 1000 * 60 * 60 * 36).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 60 * 10).toISOString(),
      },
      {
        id: 'ORD-1003',
        customerName: 'Sofia Lindqvist',
        item: 'Ergonomic Desk Lamp',
        quantity: 1,
        amount: 74.0,
        status: 'processing',
        notes: 'Gift wrap requested',
        createdAt: new Date(now - 1000 * 60 * 60 * 12).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 60 * 4).toISOString(),
      },
      {
        id: 'ORD-1004',
        customerName: 'Marcus Reid',
        item: 'Noise-Cancelling Headphones',
        quantity: 1,
        amount: 279.99,
        status: 'pending',
        notes: '',
        createdAt: new Date(now - 1000 * 60 * 60 * 2).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 60 * 2).toISOString(),
      },
    ];
    writeOrders(seedOrders);
  }
}

function readOrders() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function writeOrders(orders) {
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(orders, null, 2), 'utf-8');
  fs.renameSync(tempFile, DATA_FILE);
}

function generateOrderId(orders) {
  const maxNum = orders.reduce((max, o) => {
    const match = /^ORD-(\d+)$/.exec(o.id);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 1000);
  return `ORD-${maxNum + 1}`;
}

// GET /api/orders - List orders with optional ?status= and ?q= filters
app.get('/api/orders', (req, res) => {
  const { status, q } = req.query;
  let orders = readOrders();

  if (status && status !== 'all') {
    orders = orders.filter((o) => o.status === status);
  }

  if (q && q.trim()) {
    const term = q.trim().toLowerCase();
    orders = orders.filter(
      (o) =>
        o.id.toLowerCase().includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.item.toLowerCase().includes(term) ||
        (o.notes && o.notes.toLowerCase().includes(term))
    );
  }

  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(orders);
});

// GET /api/orders/:id - Get single order
app.get('/api/orders/:id', (req, res) => {
  const orders = readOrders();
  const order = orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  res.json(order);
});

// POST /api/orders - Create new order
app.post('/api/orders', (req, res) => {
  const { customerName, item, quantity, amount, status, notes } = req.body ?? {};

  if (!customerName || !String(customerName).trim()) {
    return res.status(400).json({ error: 'Customer name is required' });
  }
  if (!item || !String(item).trim()) {
    return res.status(400).json({ error: 'Item description is required' });
  }

  const parsedQty = Number(quantity ?? 1);
  if (!Number.isInteger(parsedQty) || parsedQty < 1) {
    return res.status(400).json({ error: 'Quantity must be a positive integer' });
  }

  const parsedAmount = Number(amount ?? 0);
  if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
    return res.status(400).json({ error: 'Amount must be a non-negative number' });
  }

  const orderStatus = status && VALID_STATUSES.includes(status) ? status : 'pending';
  const orders = readOrders();
  const now = new Date().toISOString();

  const newOrder = {
    id: generateOrderId(orders) || `ORD-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    customerName: String(customerName).trim(),
    item: String(item).trim(),
    quantity: parsedQty,
    amount: Math.round(parsedAmount * 100) / 100,
    status: orderStatus,
    notes: typeof notes === 'string' ? notes.trim() : '',
    createdAt: now,
    updatedAt: now,
  };

  orders.push(newOrder);
  writeOrders(orders);

  res.status(201).json(newOrder);
});

// PATCH /api/orders/:id - Update existing order
app.patch('/api/orders/:id', (req, res) => {
  const orders = readOrders();
  const index = orders.findIndex((o) => o.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const existing = orders[index];
  const { customerName, item, quantity, amount, status, notes } = req.body ?? {};

  if (customerName !== undefined) {
    if (!String(customerName).trim()) {
      return res.status(400).json({ error: 'Customer name cannot be empty' });
    }
    existing.customerName = String(customerName).trim();
  }

  if (item !== undefined) {
    if (!String(item).trim()) {
      return res.status(400).json({ error: 'Item description cannot be empty' });
    }
    existing.item = String(item).trim();
  }

  if (quantity !== undefined) {
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      return res.status(400).json({ error: 'Quantity must be a positive integer' });
    }
    existing.quantity = parsedQty;
  }

  if (amount !== undefined) {
    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      return res.status(400).json({ error: 'Amount must be a non-negative number' });
    }
    existing.amount = Math.round(parsedAmount * 100) / 100;
  }

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` });
    }
    existing.status = status;
  }

  if (notes !== undefined) {
    existing.notes = String(notes).trim();
  }

  existing.updatedAt = new Date().toISOString();
  orders[index] = existing;
  writeOrders(orders);

  res.json(existing);
});

// DELETE /api/orders/:id - Delete an order
app.delete('/api/orders/:id', (req, res) => {
  const orders = readOrders();
  const index = orders.findIndex((o) => o.id === req.params.id);

  if (index === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const [removed] = orders.splice(index, 1);
  writeOrders(orders);

  res.json({ deleted: true, order: removed });
});

// Return JSON for malformed request bodies
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  next(err);
});

initStorage();

app.listen(PORT, () => {
  console.log(`Order Tracker running at http://localhost:${PORT}`);
});
