import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './layouts/Layout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Payments from './pages/Payments.jsx';
import Prices from './pages/Prices.jsx';
import Reports from './pages/Reports.jsx';
import Password from './pages/Password.jsx';
import RiderHome from './pages/RiderHome.jsx';
import Records from './pages/Records.jsx';
import Riders from './pages/Riders.jsx';
import Orders from './pages/Orders.jsx';
import OrderForm from './pages/OrderForm.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import { RECORDS } from './pages/recordTypes.js';

const homeFor = (user) => (user.role === 'Admin' ? '/admin' : '/rider');

// Only for a smooth screen. The real security check is in the backend.
function Protected({ role, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Layout>{children}</Layout>;
}

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="center">Loading…</p>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={homeFor(user)} replace /> : <Login />} />
      <Route path="/admin" element={<Protected role="Admin"><Dashboard /></Protected>} />
      <Route path="/admin/payments" element={<Protected role="Admin"><Payments /></Protected>} />
      {Object.entries(RECORDS).map(([name, type]) => (
        <Route key={name} path={`/admin/${name}`} element={
          <Protected role="Admin"><Records key={name} name={name} type={type} /></Protected>
        } />
      ))}
      <Route path="/admin/prices" element={<Protected role="Admin"><Prices /></Protected>} />
      <Route path="/admin/reports" element={<Protected role="Admin"><Reports /></Protected>} />
      <Route path="/admin/password" element={<Protected role="Admin"><Password /></Protected>} />
      <Route path="/rider/password" element={<Protected role="Rider"><Password /></Protected>} />
      <Route path="/admin/riders" element={<Protected role="Admin"><Riders /></Protected>} />
      <Route path="/admin/orders" element={<Protected role="Admin"><Orders /></Protected>} />
      <Route path="/admin/orders/new" element={<Protected role="Admin"><OrderForm key="new" /></Protected>} />
      <Route path="/admin/orders/:id" element={<Protected role="Admin"><OrderDetail /></Protected>} />
      <Route path="/admin/orders/:id/edit" element={<Protected role="Admin"><OrderForm key="edit" /></Protected>} />
      <Route path="/rider" element={<Protected role="Rider"><RiderHome /></Protected>} />
      <Route path="*" element={<Navigate to={user ? homeFor(user) : '/login'} replace />} />
    </Routes>
  );
}
