/**
 * Character limits of every free-text field, in one place: the zod schemas enforce them on the
 * server and the UI uses the same numbers for `maxLength` and counters. Short on purpose:
 * these are names, phone numbers and one-line notes, not documents.
 */
export const LIMITS = {
  personName: 100, // customer / user / new customer from an import
  login: 30,
  passwordMin: 10, // when creating or changing a password
  password: 72, // max, when creating or changing a password
  passwordLogin: 100, // when signing in (accepts passwords created under the old limit)
  phone: 20,
  address: 150,
  customerNotes: 250,
  productName: 60,
  productDescription: 150,
  orderNotes: 250,
  paymentNotes: 150,
  message: 1000, // message to the customer (WhatsApp)
  search: 60,
  document: 20, // CPF, free text
  position: 60, // employee role/cargo
  accountCategoryName: 60,
  accountDescription: 150,
} as const;
