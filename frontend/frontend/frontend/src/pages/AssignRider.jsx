import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Field from './Field.jsx';

export default function AssignRider({ onAssign }) {
  const [riders, setRiders] = useState([]);
  const [riderId, setRiderId] = useState('');

  useEffect(() => {
    api('/riders').then((res) => setRiders(res.data.filter(
      (r) => r.account_status === 'Active' && r.availability_status === 'Available')))
      .catch(() => setRiders([]));
  }, []);

  return (
    <div className="card">
      <Field label="Assign a Rider" value={riderId} onChange={setRiderId}
        choices={[['', riders.length ? 'Choose…' : 'No Rider is available'],
          ...riders.map((r) => [r.rider_id, `${r.name} (${r.active_orders} of 3 active)`])]} />
      <div className="actions">
        <button className="primary" disabled={!riderId} onClick={() => onAssign(Number(riderId))}>Assign</button>
      </div>
    </div>
  );
}
