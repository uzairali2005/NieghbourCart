import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export default function AreaHome({ title, path }) {
  const [message, setMessage] = useState('Checking…');

  useEffect(() => {
    api(path)
      .then((res) => setMessage(res.message))
      .catch((err) => setMessage(err.message));
  }, [path]);

  return (
    <>
      <h1>{title}</h1>
      <p>{message}</p>
    </>
  );
}
