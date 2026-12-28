import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';
import { useLanguage } from '../i18n.jsx';
import { disablePush } from '../services/push.js';

const LINKS = [
  ['/admin', 'Today'], ['/admin/orders', 'Orders'], ['/admin/payments', 'Cash'], ['/admin/reports', 'Reports'],
  ['/admin/customers', 'Customers'], ['/admin/shops', 'Shops'],
  ['/admin/prices', 'Prices'], ['/admin/zones', 'Zones'], ['/admin/riders', 'Riders'],
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const { lang, toggle, t } = useLanguage();
  const { pathname } = useLocation();

  if (user.role !== 'Admin') {
    return (
      <div className="shell rider" lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
        <header className="top">
          <span dir="ltr"><Brand /></span>
          <div className="actions">
            <button onClick={toggle} lang={lang === 'ur' ? 'en' : 'ur'}>
              {lang === 'ur' ? 'English' : 'اردو'}
            </button>
            <button onClick={async () => { await disablePush().catch(() => {}); logout(); }}>{t('logout')}</button>
          </div>
        </header>
        <main>
          {children}
          <p>
            {pathname === '/rider/password'
              ? <Link to="/rider">{t('home')}</Link>
              : <Link to="/rider/password">{t('password')}</Link>}
          </p>
        </main>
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
          <NavLink to="/admin/password">Change password</NavLink>
          <button onClick={logout}>Log out</button>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
