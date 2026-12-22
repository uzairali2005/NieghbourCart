// Each field: [name, label, options]
export const RECORDS = {
  customers: {
    title: 'Customers', key: 'customer_id', columns: ['name', 'phone', 'default_address'],
    fields: [
      ['name', 'Name', { required: true }],
      ['phone', 'Phone', { required: true }],
      ['default_address', 'Address', { required: true }],
      ['landmark', 'Landmark'],
      ['language', 'Language', { choices: ['Urdu', 'English'] }],
      ['notes', 'Notes'],
    ],
  },
  shops: {
    title: 'Partner Shops', key: 'shop_id', columns: ['shop_name', 'address', 'status'],
    fields: [
      ['shop_name', 'Shop name', { required: true }],
      ['address', 'Address', { required: true }],
      ['contact_number', 'Contact number', { required: true }],
      ['payment_terms', 'Payment terms'],
      ['status', 'Status', { choices: ['Active', 'Inactive'] }],
    ],
  },
  zones: {
    title: 'Delivery Zones', key: 'zone_id', columns: ['zone_name', 'delivery_fee'],
    fields: [
      ['zone_name', 'Zone name', { required: true }],
      ['delivery_fee', 'Delivery fee (PKR)', { required: true, type: 'number' }],
    ],
  },
};
