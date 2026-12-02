const domain = 'store-ratings.example';

export const accounts = [
  { key: 'OWNER_MIRA', name: 'Mira Anjali Srinivasan', email: 'mira@' + domain, address: '17 Lake Road, Chennai', role: 'owner' },
  { key: 'OWNER_ROHAN', name: 'Rohan Sameer Deshpande', email: 'rohan@' + domain, address: '24 Park Avenue, Pune', role: 'owner' },
  { key: 'CUSTOMER_ASHA', name: 'Asha Malini Subramanian', email: 'asha@' + domain, address: '8 Garden Lane, Chennai', role: 'user' },
  { key: 'CUSTOMER_NEIL', name: 'Neil Arvind Fernandes', email: 'neil@' + domain, address: '32 River Walk, Pune', role: 'user' },
  { key: 'CUSTOMER_TARA', name: 'Tara Kavitha Krishnan', email: 'tara@' + domain, address: '11 Banyan Lane, Bengaluru', role: 'user' },
];

export const stores = [
  {
    name: 'Banyan Lane Booksellers', email: 'banyan@' + domain, address: '42 Banyan Lane, Chennai',
    owner: 'OWNER_MIRA', ratings: { CUSTOMER_ASHA: 5, CUSTOMER_NEIL: 4, CUSTOMER_TARA: 5 },
  },
  {
    name: 'The Copper Kettle Bakery', email: 'copper@' + domain, address: '18 Park Avenue, Pune',
    owner: 'OWNER_ROHAN', ratings: { CUSTOMER_ASHA: 4, CUSTOMER_NEIL: 5, CUSTOMER_TARA: 3 },
  },
  {
    name: 'Fern and Moss Garden Supply', email: 'fern@' + domain, address: '6 Garden Lane, Bengaluru',
    ratings: { CUSTOMER_NEIL: 4, CUSTOMER_TARA: 5 },
  },
  {
    name: 'Harbour Street Handcrafts', email: 'harbour@' + domain, address: '27 Harbour Street, Kochi',
    ratings: {},
  },
  {
    name: 'Marigold Corner Groceries', email: 'marigold@' + domain, address: '25 Lake Road, Chennai',
    ratings: { CUSTOMER_ASHA: 5, CUSTOMER_NEIL: 3, CUSTOMER_TARA: 4 },
  },
  {
    name: 'Second Story Record Shop', email: 'secondstory@' + domain, address: '9 Camp Road, Pune',
    ratings: { CUSTOMER_ASHA: 2, CUSTOMER_NEIL: 4 },
  },
  {
    name: 'Blue Fig Tea and Pantry', email: 'bluefig@' + domain, address: '16 Church Street, Bengaluru',
    ratings: { CUSTOMER_NEIL: 1, CUSTOMER_TARA: 4 },
  },
  {
    name: 'Cedar Court Bicycle Repair', email: 'cedarcourt@' + domain, address: '34 Marine Drive, Kochi',
    ratings: {},
  },
];
