export default function Brand() {
  return (
    <span className="brand">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <path d="M10 13 16 4l6 9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M3 13h26l-3.5 14h-19z" fill="#f5b82e" />
        <path d="M12 18v4M20 18v4" stroke="#16251f" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span className="name">
        NeighbourCart
        <span className="name-ur" lang="ur" dir="rtl">نیبر کارٹ</span>
      </span>
    </span>
  );
}
