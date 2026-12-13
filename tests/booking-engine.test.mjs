globalThis.document = {
  addEventListener: () => {},
  dispatchEvent: () => {},
};
globalThis.window = globalThis;
globalThis.performance = { now: () => Date.now() };

const { BookingEngine } = await import('../src/assets/js/components/BookingEngine.js');

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const translations = {
  es: {
    experiences: {
      items: [
        { id: 'shared', price: '90 €', capacity: '12 pax' },
        { id: 'private', price: '750 €', capacity: '22 pax' },
      ],
    },
  },
};

describe('BookingEngine — pure logic', () => {
  it('parseCapacity extracts numeric capacity', (t) => {
    const engine = new BookingEngine(null, translations, 'es');
    assert.strictEqual(engine.parseCapacity('12 pax'), 12);
    assert.strictEqual(engine.parseCapacity('22 pax'), 22);
    assert.strictEqual(engine.parseCapacity('no number'), 20);
  });

  it('getNextDays returns ISO strings starting today', (t) => {
    const engine = new BookingEngine(null, translations, 'es');
    const days = engine.getNextDays(3);
    assert.strictEqual(days.length, 3);
    assert.match(days[0], /^\d{4}-\d{2}-\d{2}$/);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    assert.strictEqual(days[0], today.toISOString().split('T')[0]);
  });

  it('isHighSeason is June through September', (t) => {
    const engine = new BookingEngine(null, translations, 'es');
    const june = new Date(2026, 5, 15);
    const sept = new Date(2026, 8, 15);
    const jan = new Date(2026, 0, 15);
    assert.ok(engine.isHighSeason(june));
    assert.ok(engine.isHighSeason(sept));
    assert.ok(!engine.isHighSeason(jan));
  });

  it('getDepartureTimes returns known times', (t) => {
    const engine = new BookingEngine(null, translations, 'es');
    assert.deepStrictEqual(engine.getDepartureTimes('shared'), ['10:30', '14:30', '18:30']);
    assert.deepStrictEqual(engine.getDepartureTimes('private'), ['10:00', '12:00', '14:00', '16:00', '18:00']);
    assert.deepStrictEqual(engine.getDepartureTimes('unknown'), ['10:30', '14:30', '18:30']);
  });

  it('generateMockAvailability returns availability with price rules', (t) => {
    const engine = new BookingEngine(null, translations, 'es');
    const data = engine.generateMockAvailability('shared', '2026-07-15');
    assert.ok(data);
    assert.strictEqual(data.experienceId, 'shared');
    const day = data.availability['2026-07-15'];
    assert.ok(day);
    assert.ok(day.available >= 0);
    assert.ok(day.capacity > 0);
    assert.ok(day.price > 0);
    assert.ok(day.isHighSeason);
  });
});
