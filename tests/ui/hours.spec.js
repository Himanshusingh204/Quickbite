import { describe, it, expect } from 'vitest';
import { isOpenNow, to12h, toMinutes } from '../../src/lib/hours.js';

// 10:00 IST is 04:30 UTC
const at = (istHHMM) => {
  const [h, m] = istHHMM.split(':').map(Number);
  const utc = h * 60 + m - 330; // IST is UTC+05:30
  return new Date(Date.UTC(2026, 10, 23, 0, 0) + utc * 60000);
};

describe('hours', () => {
  it('is open inside the hours and closed outside', () => {
    expect(isOpenNow('10:00', '23:00', at('12:00'))).toBe(true);
    expect(isOpenNow('10:00', '23:00', at('09:59'))).toBe(false);
    expect(isOpenNow('10:00', '23:00', at('23:00'))).toBe(false); // closing minute is closed
  });

  it('handles hours that run past midnight', () => {
    expect(isOpenNow('18:00', '02:00', at('23:30'))).toBe(true);
    expect(isOpenNow('18:00', '02:00', at('01:30'))).toBe(true);
    expect(isOpenNow('18:00', '02:00', at('12:00'))).toBe(false);
  });

  it('does not claim open when opening equals closing', () => {
    expect(isOpenNow('10:00', '10:00', at('12:00'))).toBe(false);
  });

  it('formats times for display', () => {
    expect(to12h('10:00')).toBe('10:00 AM');
    expect(to12h('23:05')).toBe('11:05 PM');
    expect(to12h('00:30')).toBe('12:30 AM');
    expect(toMinutes('01:15')).toBe(75);
  });
});
