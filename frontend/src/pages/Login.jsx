import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';

export default function Login() {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="signin">
      <section className="pitch">
        <Brand />
        <h1>Your corner shop, at your door.</h1>
        <p className="urdu" lang="ur" dir="rtl">آپ کی گلی کی دکان، آپ کے دروازے پر</p>
        <p>Send your list by message or phone. A rider buys it nearby and you pay in cash.</p>
        <div className="slip" aria-hidden="true">
          <h3>Today’s list</h3>
          <ul className="lines">
            <li><span>Atta</span><span>5 kg</span></li>
            <li><span>Doodh</span><span>2 litre</span></li>
            <li><span>Anday</span><span>1 dozen</span></li>
            <li><span>Chai patti</span><span>1 pack</span></li>
          </ul>
        </div>
      </section>
      <form onSubmit={handleSubmit}>
        <h2 className="both">Staff log in <span lang="ur">لاگ ان</span></h2>
        <label>
          <span className="both">Username <span lang="ur">صارف کا نام</span></span>
          <input value={username} onChange={(e) => setUsername(e.target.value)}
            autoComplete="username" autoCapitalize="none" required />
        </label>
        <label>
          <span className="both">Password <span lang="ur">پاس ورڈ</span></span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary big" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      </form>
    </div>
  );
}
