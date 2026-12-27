import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'orders.json');

export const VALID_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

function initStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DATA_FILE)) {
    const now = Date.now();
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

export function readOrders() {
  initStorage();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const orders = JSON.parse(raw);
    return orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } catch {
    return [];
  }
}

export function writeOrders(orders) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(orders, null, 2), 'utf-8');
  fs.renameSync(tempFile, DATA_FILE);
}

export function generateOrderId(orders) {
  const maxNum = orders.reduce((max, o) => {
    const match = /^ORD-(\d+)$/.exec(o.id);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 1000);
  return `ORD-${maxNum + 1}` || `ORD-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}
