export default function Field({ label, value, onChange, choices, ...rest }) {
  return (
    <label>
      {label}
      {choices ? (
        <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest}>
          {choices.map((c) => {
            const [v, text] = Array.isArray(c) ? c : [c, c];
            return <option key={v} value={v}>{text}</option>;
          })}
        </select>
      ) : (
        <input value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
      )}
    </label>
  );
}
