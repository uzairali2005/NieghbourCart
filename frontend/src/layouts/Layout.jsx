import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';

const LINKS = [
  ['/admin', 'Today'], ['/admin/orders', 'Orders'], ['/admin/payments', 'Cash'],
  ['/admin/customers', 'Customers'], ['/admin/shops', 'Shops'],
  ['/admin/zones', 'Zones'], ['/admin/riders', 'Riders'],
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();

  if (user.role !== 'Admin') {
    return (
      <div className="shell rider">
        <header className="top">
          <Brand />
          <button onClick={logout}>Log out</button>
        </header>
        <main>{children}</main>
      </div>
    );
  }

  return (
    <div className="shell admin">
      <header className="side">
        <Brand />
        <nav>
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/admin'}>{label}</NavLink>
          ))}
        </nav>
        <div className="who">
          <span>Signed in as {user.username}</span>
          <button onClick={logout}>Log out</button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
