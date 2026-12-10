import { describe, expect, it } from 'vitest';
import { derivePaymentStatus, paidAtFor } from './ledger';

describe('derivePaymentStatus', () => {
  it('is PENDING when nothing was paid', () => {
    expect(derivePaymentStatus(10_000, 0)).toBe('PENDING');
  });

  it('is PARTIAL when paid is between zero and the total', () => {
    expect(derivePaymentStatus(10_000, 1)).toBe('PARTIAL');
    expect(derivePaymentStatus(10_000, 9_999)).toBe('PARTIAL');
  });

  it('is PAID when paid reaches the total', () => {
    expect(derivePaymentStatus(10_000, 10_000)).toBe('PAID');
  });

  it('is PAID when paid exceeds the total (defensive)', () => {
    expect(derivePaymentStatus(10_000, 12_000)).toBe('PAID');
  });

  it('never goes below PENDING for a negative paid value', () => {
    expect(derivePaymentStatus(10_000, -500)).toBe('PENDING');
  });
});

describe('paidAtFor', () => {
  it('uses noon in Maceio for a backdated payment', () => {
    expect(paidAtFor('2020-01-15').toISOString()).toBe('2020-01-15T15:00:00.000Z');
  });
});
