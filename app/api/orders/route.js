import { NextResponse } from 'next/server';
import { readOrders, writeOrders, generateOrderId, VALID_STATUSES } from '@/lib/orders';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const q = searchParams.get('q');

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

  return NextResponse.json(orders);
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { customerName, item, quantity, amount, status, notes } = body;

  if (!customerName || !String(customerName).trim()) {
    return NextResponse.json({ error: 'Customer name is required' }, { status: 400 });
  }
  if (!item || !String(item).trim()) {
    return NextResponse.json({ error: 'Item description is required' }, { status: 400 });
  }

  const parsedQty = Number(quantity ?? 1);
  if (!Number.isInteger(parsedQty) || parsedQty < 1) {
    return NextResponse.json({ error: 'Quantity must be a positive integer' }, { status: 400 });
  }

  const parsedAmount = Number(amount ?? 0);
  if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
    return NextResponse.json({ error: 'Amount must be a non-negative number' }, { status: 400 });
  }

  const orderStatus = status && VALID_STATUSES.includes(status) ? status : 'pending';
  const orders = readOrders();
  const now = new Date().toISOString();

  const newOrder = {
    id: generateOrderId(orders),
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

  return NextResponse.json(newOrder, { status: 201 });
}
