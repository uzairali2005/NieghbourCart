export default function Status({ value }) {
  return <span className={`status s-${value.toLowerCase().replaceAll(' ', '-')}`}>{value}</span>;
}
