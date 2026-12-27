import './globals.css';

export const metadata = {
  title: 'Orderly — Order Tracking',
  description: 'Minimalistic modern order tracking with persistent storage',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
