import { describe, expect, it } from 'vitest';
import { cents, isHalfStep, isoDate, lineCents } from './common';

describe('lineCents', () => {
  it('multiplies whole quantities by the unit price', () => {
    expect(lineCents(3, 1250)).toBe(3750);
  });

  it('handles half quantities (half a bag)', () => {
    expect(lineCents(0.5, 2500)).toBe(1250);
    expect(lineCents(2.5, 1000)).toBe(2500);
  });

  it('rounds to whole cents when the half does not divide evenly', () => {
    expect(lineCents(0.5, 1001)).toBe(501); // 500.5 -> 501
    expect(lineCents(1.5, 333)).toBe(500); // 499.5 -> 500
  });

  it('always returns an integer', () => {
    for (const q of [0.5, 1, 1.5, 2, 7.5]) {
      for (const p of [1, 99, 333, 1001, 2599]) {
        expect(Number.isInteger(lineCents(q, p))).toBe(true);
      }
    }
  });

  it('is zero for zero quantity', () => {
    expect(lineCents(0, 1000)).toBe(0);
  });
});

describe('isHalfStep', () => {
  it('accepts multiples of 0.5', () => {
    for (const n of [0, 0.5, 1, 1.5, 10, 99.5]) expect(isHalfStep(n)).toBe(true);
  });

  it('rejects other fractions and non-finite values', () => {
    for (const n of [0.25, 1.3, 0.1, Number.NaN, Infinity]) expect(isHalfStep(n)).toBe(false);
  });
});

describe('cents', () => {
  it('accepts non-negative integers only', () => {
    expect(cents.safeParse(0).success).toBe(true);
    expect(cents.safeParse(1999).success).toBe(true);
    expect(cents.safeParse(19.99).success).toBe(false);
    expect(cents.safeParse(-1).success).toBe(false);
  });
});

describe('isoDate', () => {
  it('accepts real YYYY-MM-DD dates', () => {
    expect(isoDate.safeParse('2026-04-21').success).toBe(true);
  });

  it('rejects wrong formats and impossible dates', () => {
    expect(isoDate.safeParse('21/04/2026').success).toBe(false);
    expect(isoDate.safeParse('2026-13-40').success).toBe(false);
    expect(isoDate.safeParse('2026-4-1').success).toBe(false);
  });
});
