import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';
import { useLanguage } from '../i18n.jsx';
import { disablePush } from '../services/push.js';

// used for every order
const DAILY = [['/admin', 'Today'], ['/admin/orders', 'Orders'], ['/admin/payments', 'Cash']];
// opened now and then
const MANAGE = [
  ['/admin/riders', 'Riders'], ['/admin/customers', 'Customers'], ['/admin/shops', 'Shops'],
  ['/admin/prices', 'Prices'], ['/admin/zones', 'Zones'], ['/admin/reports', 'Reports'],
];
const link = ([to, label]) => <NavLink key={to} to={to} end={to === '/admin'}>{label}</NavLink>;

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
          {DAILY.map(link)}
          <span className="group">Manage</span>
          <div className="manage">{MANAGE.map(link)}</div>
        </nav>
        <div className="who">
          <span>{user.username}</span>
          <div>
            <NavLink to="/admin/password">Password</NavLink>
            <button onClick={logout}>Log out</button>
          </div>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
