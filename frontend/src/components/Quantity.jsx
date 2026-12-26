// Keeps "how many" apart from the pack size, so "1" of "1kg" never reads as "11"
const URDU_UNITS = { kg: 'کلو', g: 'گرام', litre: 'لیٹر', liter: 'لیٹر', ml: 'ملی لیٹر', dozen: 'درجن', pack: 'پیکٹ', packet: 'پیکٹ', piece: 'عدد' };

export default function Quantity({ quantity, unit, urdu = false }) {
  const size = (unit ?? '').trim();
  const isPackSize = /^\d/.test(size); // for example "1kg" or "500 g"
  const word = urdu ? URDU_UNITS[size.toLowerCase()] ?? size : size;
  return (
    <span className="qty" dir={urdu && !isPackSize ? 'rtl' : 'ltr'}>
      <b>{Number(quantity)}</b>
      {isPackSize ? <span>× {size}</span> : <span>{word || '×'}</span>}
    </span>
  );
}
