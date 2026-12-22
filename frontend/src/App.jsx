import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './layouts/Layout.jsx';
import Login from './pages/Login.jsx';
import AreaHome from './pages/AreaHome.jsx';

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
      <Route path="/admin" element={
        <Protected role="Admin"><AreaHome title="Admin Dashboard" path="/admin/summary" /></Protected>
      } />
      <Route path="/rider" element={
        <Protected role="Rider"><AreaHome title="My Deliveries" path="/rider/summary" /></Protected>
      } />
      <Route path="*" element={<Navigate to={user ? homeFor(user) : '/login'} replace />} />
    </Routes>
  );
}
