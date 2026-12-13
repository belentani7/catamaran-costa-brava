globalThis.performance = { now: () => Date.now() };

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildBoat, buildSea, BOAT } from '../src/assets/js/components/Catamaran3D.js';

function vectorLen(v) {
  return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

describe('Catamaran3D — procedural geometry', () => {
  it('BOAT dimensions are sane charter-catamaran values', (t) => {
    assert.strictEqual(BOAT.loa, 12.0);
    assert.ok(BOAT.mastHeight > 0);
    assert.ok(BOAT.draft > 0);
  });

  it('buildBoat returns indexed triangle soup with matching buffers', (t) => {
    const boat = buildBoat();
    assert.ok(boat.count > 0);
    assert.ok(boat.pos.length > 0);
    assert.strictEqual(boat.pos.length % 3, 0);
    assert.strictEqual(boat.nrm.length, boat.pos.length);
    assert.strictEqual(boat.col.length, boat.pos.length);
    assert.strictEqual(boat.count, boat.pos.length / 3);
  });

  it('boat normals are unit vectors', (t) => {
    const boat = buildBoat();
    const nrm = boat.nrm;
    let bad = 0;
    for (let i = 0; i < nrm.length; i += 3) {
      const len = vectorLen([nrm[i], nrm[i + 1], nrm[i + 2]]);
      if (Math.abs(len - 1) > 1e-4) bad++;
    }
    assert.strictEqual(bad, 0, `${bad} non-unit normals found`);
  });

  it('buildSea returns grid positions and indices', (t) => {
    const sea = buildSea(90, 120);
    assert.ok(sea.pos.length > 0);
    assert.strictEqual(sea.pos.length % 2, 0);
    assert.ok(sea.idx.length > 0);
    assert.strictEqual(sea.idx.length % 3, 0);
  });
});
