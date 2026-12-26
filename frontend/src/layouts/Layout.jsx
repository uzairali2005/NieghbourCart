import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  return (
    <>
      <header>
        <strong>NeighbourCart</strong>
        <span>{user.username} ({user.role})</span>
        <button onClick={logout}>Log out</button>
      </header>
      {user.role === 'Admin' && (
        <nav>
          <NavLink to="/admin" end>Home</NavLink>
          <NavLink to="/admin/orders">Orders</NavLink>
          <NavLink to="/admin/customers">Customers</NavLink>
          <NavLink to="/admin/shops">Shops</NavLink>
          <NavLink to="/admin/zones">Zones</NavLink>
          <NavLink to="/admin/riders">Riders</NavLink>
          <NavLink to="/admin/payments">Cash</NavLink>
        </nav>
      )}
      <main>{children}</main>
    </>
  );
}
