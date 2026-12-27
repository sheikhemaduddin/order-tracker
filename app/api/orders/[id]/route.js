import { NextResponse } from 'next/server';
import { readOrders, writeOrders, VALID_STATUSES } from '@/lib/orders';

export async function GET(_request, context) {
  const { id } = await context.params;
  const orders = readOrders();
  const order = orders.find((o) => o.id === id);

  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  return NextResponse.json(order);
}

export async function PATCH(request, context) {
  const { id } = await context.params;
  const orders = readOrders();
  const index = orders.findIndex((o) => o.id === id);

  if (index === -1) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const existing = orders[index];
  const { customerName, item, quantity, amount, status, notes } = body;

  if (customerName !== undefined) {
    if (!String(customerName).trim()) {
      return NextResponse.json({ error: 'Customer name cannot be empty' }, { status: 400 });
    }
    existing.customerName = String(customerName).trim();
  }

  if (item !== undefined) {
    if (!String(item).trim()) {
      return NextResponse.json({ error: 'Item description cannot be empty' }, { status: 400 });
    }
    existing.item = String(item).trim();
  }

  if (quantity !== undefined) {
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      return NextResponse.json({ error: 'Quantity must be a positive integer' }, { status: 400 });
    }
    existing.quantity = parsedQty;
  }

  if (amount !== undefined) {
    const parsedAmount = Number(amount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 0) {
      return NextResponse.json({ error: 'Amount must be a non-negative number' }, { status: 400 });
    }
    existing.amount = Math.round(parsedAmount * 100) / 100;
  }

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }
    existing.status = status;
  }

  if (notes !== undefined) {
    existing.notes = String(notes).trim();
  }

  existing.updatedAt = new Date().toISOString();
  orders[index] = existing;
  writeOrders(orders);

  return NextResponse.json(existing);
}

export async function DELETE(_request, context) {
  const { id } = await context.params;
  const orders = readOrders();
  const index = orders.findIndex((o) => o.id === id);

  if (index === -1) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  const [removed] = orders.splice(index, 1);
  writeOrders(orders);

  return NextResponse.json({ deleted: true, order: removed });
}
