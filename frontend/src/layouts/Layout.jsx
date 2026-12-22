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
      <main>{children}</main>
    </>
  );
}
