/* Verificación de la geometría del visor 3D sin navegador ni WebGL.
   Copia los módulos a .mjs en un directorio temporal, los importa y valida
   que los vértices sean finitos y que las cotas del modelo coincidan con las
   dimensiones publicadas en la sección.

   Uso: node scripts/verify-catamaran3d.mjs
*/
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(here, '..', 'src', 'assets', 'js', 'components');

const dir = await mkdtemp(path.join(tmpdir(), 'cat3d-'));
const glSource = await readFile(path.join(srcDir, 'Catamaran3D-gl.js'), 'utf8');
const appSource = await readFile(path.join(srcDir, 'Catamaran3D.js'), 'utf8');

await writeFile(path.join(dir, 'Catamaran3D-gl.mjs'), glSource, 'utf8');
await writeFile(
  path.join(dir, 'Catamaran3D.mjs'),
  appSource.replace(/from '\.\/Catamaran3D-gl\.js'/, "from './Catamaran3D-gl.mjs'"),
  'utf8',
);

const { buildBoat, buildSea, BOAT } = await import(pathToFileURL(path.join(dir, 'Catamaran3D.mjs')).href);

function bounds(pos) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = pos[i + k];
      assert.ok(Number.isFinite(v), `vértice no finito en el índice ${i + k}`);
      if (v < min[k]) min[k] = v;
      if (v > max[k]) max[k] = v;
    }
  }
  return { min, max };
}

const boat = buildBoat();
assert.ok(boat.count > 0, 'el casco debe generar triángulos');
assert.equal(boat.pos.length, boat.count * 3, 'posiciones y cuenta deben cuadrar');
assert.equal(boat.nrm.length, boat.count * 3, 'normales y cuenta deben cuadrar');
assert.equal(boat.col.length, boat.count * 3, 'colores y cuenta deben cuadrar');

let badNormals = 0;
for (let i = 0; i < boat.nrm.length; i += 3) {
  const len = Math.hypot(boat.nrm[i], boat.nrm[i + 1], boat.nrm[i + 2]);
  if (Math.abs(len - 1) > 1e-3) badNormals += 1;
}
assert.equal(badNormals, 0, 'todas las normales deben ser unitarias');

const b = bounds(boat.pos);
const beam = b.max[0] - b.min[0];
const loa = b.max[2] - b.min[2];
const mast = b.max[1];

assert.ok(Math.abs(beam - 7.0) < 0.35, `manga del modelo fuera de rango: ${beam.toFixed(2)}`);
assert.ok(Math.abs(loa - 12.0) < 2.6, `eslora del modelo fuera de rango: ${loa.toFixed(2)}`);
assert.ok(Math.abs(mast - BOAT.mastHeight) < 1.2, `palo del modelo fuera de rango: ${mast.toFixed(2)}`);
assert.ok(b.min[1] < -0.5 && b.min[1] > -1.4, `calado del modelo fuera de rango: ${b.min[1].toFixed(2)}`);

const sea = buildSea(90, 120);
assert.equal(sea.pos.length, (121 * 121) * 2, 'rejilla del mar incompleta');
assert.equal(sea.idx.length, 120 * 120 * 6, 'índices del mar incompletos');

console.log(JSON.stringify({
  boatTriangles: boat.count,
  boatVertices: boat.pos.length / 3,
  beam: +beam.toFixed(2),
  loa: +loa.toFixed(2),
  mast: +mast.toFixed(2),
  draft: +b.min[1].toFixed(2),
  seaTriangles: sea.idx.length / 3,
  ok: true,
}, null, 2));
