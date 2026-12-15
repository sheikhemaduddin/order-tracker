import { readOrders } from '@/lib/orders';
import OrderTracker from '@/components/OrderTracker';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const initialOrders = readOrders();
  return <OrderTracker initialOrders={initialOrders} />;
}
