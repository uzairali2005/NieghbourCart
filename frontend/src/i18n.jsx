// Rider screens can be shown in Urdu or English. The database always stores English.
import { createContext, useContext, useState } from 'react';

const WORDS = {
  en: {
    logout: 'Log out', title: 'My Deliveries', loading: 'Loading…',
    none: 'No deliveries right now. New ones appear here by themselves.',
    near: 'near', note: 'Note', order: 'Order', buyFrom: 'Buy from', substitute: 'substitute OK',
    takeCash: 'Take cash', pickedUp: 'I picked up the items', going: 'I am going to the customer',
    delivered: 'Delivered and cash taken', call: 'Call', problem: 'Report a problem',
    cashTaken: 'Cash you took (PKR)', whatProblem: 'What is the problem?',
    whyDifferent: 'Why is the amount different?', choose: 'Choose…', other: 'Other reason',
    write: 'Write the reason', save: 'Save delivery', send: 'Send problem', back: 'Go back',
    handover: 'Cash to hand over', gave: 'I gave this to the Admin',
    done: 'Delivered', area: 'Area', cash: 'Cash (PKR)', failed: 'That did not work.',
    password: 'Change password', currentPassword: 'Current password', newPassword: 'New password (at least 8 characters)',
    againPassword: 'New password again', mismatch: 'The two new passwords are different.', passwordDone: 'Password changed.',
    home: 'My Deliveries',
    notify: 'Turn on notifications', notifyOn: 'Notifications are on for new orders.',
    notifyBlocked: 'Notifications are blocked. Allow them in your browser settings.',
  },
  ur: {
    logout: 'لاگ آؤٹ', title: 'میری ڈیلیوریاں', loading: 'انتظار کریں…',
    none: 'ابھی کوئی ڈیلیوری نہیں۔ نئی ڈیلیوری خود یہاں آ جائے گی۔',
    near: 'قریب', note: 'ہدایت', order: 'آرڈر', buyFrom: 'اس دکان سے خریدیں:', substitute: 'متبادل چلے گا',
    takeCash: 'رقم وصول کریں', pickedUp: 'میں نے سامان لے لیا', going: 'میں گاہک کے پاس جا رہا ہوں',
    delivered: 'سامان پہنچا دیا اور رقم لے لی', call: 'کال کریں', problem: 'مسئلہ بتائیں',
    cashTaken: 'وصول کی گئی رقم (روپے)', whatProblem: 'کیا مسئلہ ہے؟',
    whyDifferent: 'رقم مختلف کیوں ہے؟', choose: 'وجہ چنیں…', other: 'کوئی اور وجہ',
    write: 'وجہ لکھیں', save: 'ڈیلیوری محفوظ کریں', send: 'مسئلہ بھیجیں', back: 'واپس',
    handover: 'جمع کرانے والی رقم', gave: 'میں نے رقم ایڈمن کو دے دی',
    done: 'پہنچائے گئے آرڈر', area: 'علاقہ', cash: 'رقم (روپے)', failed: 'یہ کام نہیں ہوا۔',
    password: 'پاس ورڈ بدلیں', currentPassword: 'موجودہ پاس ورڈ', newPassword: 'نیا پاس ورڈ (کم از کم 8 حروف)',
    againPassword: 'نیا پاس ورڈ دوبارہ', mismatch: 'دونوں نئے پاس ورڈ ایک جیسے نہیں۔', passwordDone: 'پاس ورڈ بدل گیا۔',
    home: 'میری ڈیلیوریاں',
    notify: 'نوٹیفکیشن آن کریں', notifyOn: 'نئے آرڈر کی اطلاع آن ہے۔',
    notifyBlocked: 'اطلاع بند ہے۔ براؤزر کی سیٹنگ میں اجازت دیں۔',
  },
};

// Order and payment statuses, shown in Urdu
const STATUS_UR = {
  Assigned: 'آرڈر ملا', 'Picked Up': 'سامان لیا', 'Out for Delivery': 'راستے میں',
  Delivered: 'پہنچا دیا', Collected: 'رقم وصول', 'Handed Over': 'رقم جمع',
  Verified: 'تصدیق شدہ',
};

// [saved in English for the Admin, shown to the Rider in Urdu]
export const REASONS = {
  problem: [
    ['Nobody at home', 'گھر پر کوئی نہیں'],
    ['Address not found', 'پتہ نہیں ملا'],
    ['Customer did not answer the phone', 'گاہک نے فون نہیں اٹھایا'],
    ['Customer refused the order', 'گاہک نے سامان لینے سے انکار کیا'],
    ['Items not available at the shop', 'دکان پر سامان موجود نہیں'],
  ],
  amount: [
    ['Customer paid less', 'گاہک نے کم رقم دی'],
    ['Customer paid more', 'گاہک نے زیادہ رقم دی'],
    ['An item was not available', 'ایک چیز نہیں ملی'],
    ['Price changed at the shop', 'دکان پر قیمت بدل گئی'],
  ],
};

const Language = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem('nc-lang') || 'ur'; } catch { return 'ur'; }
  });
  function toggle() {
    const next = lang === 'ur' ? 'en' : 'ur';
    setLang(next);
    try { localStorage.setItem('nc-lang', next); } catch { /* choice is not remembered */ }
  }
  const value = {
    lang,
    toggle,
    t: (key) => WORDS[lang][key],
    status: (name) => (lang === 'ur' ? STATUS_UR[name] ?? name : name),
  };
  return <Language.Provider value={value}>{children}</Language.Provider>;
}

export const useLanguage = () => useContext(Language);
