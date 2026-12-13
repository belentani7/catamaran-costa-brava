/* ==========================================================================
   Fidelidad de contenido — Catamaran Costa Brava
   Elimina del árbol de locales las afirmaciones no verificables contra las
   fuentes del propio negocio (catamaran-costabrava.com y
   despedidascostabrava.com) y fija los datos comprobados.

   Datos comprobados (fuente: catamaran-costabrava.com, 2026-12-13):
   - tiquet 50 €/persona
   - salidas 11:00–15:00 y 15:00–19:00
   - aforo 146 plazas, mínimo 5
   - incluye barbacoa, bebidas (5 consumiciones + agua ilimitada) y DJ
   - alternativa vegana/vegetariana avisando con 48 h
   - embarques: Blanes, Fenals, Lloret; Tossa, Sant Feliu y Platja d'Aro
     sólo en exclusiva

   Uso: node scripts/fidelity-fix.cjs [--dry]
   ========================================================================== */

const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, '..', 'src', 'locales');
const DRY = process.argv.includes('--dry');

const VERIFIED_PRICE = '50 €';
const VERIFIED_DURATION = '4 h';
const VERIFIED_SCHEDULE = '11:00–15:00 · 15:00–19:00';

// Productos que no existen en la oferta real del operador.
const INVENTED_EXPERIENCE_IDS = ['sunset', 'private'];

// Un highlight que afirmaba que la barbacoa era opcional y de pago.
const FALSE_HIGHLIGHT = /barbacoa|barbecue|bbq|asador|grill|brasa/i;

// Afirmaciones de política inventadas: suplementos, normas de capitanía,
// accesibilidad no comprobada y condiciones de cancelación.
const UNVERIFIED_FAQ = [
  /15\s*€/,
  /48\s*h/,
  /24\s*h/,
  /capitan[ií]a/i,
  /rampa|accesib|accessible|wheelchair|rollstuhl|rolstoel|acessív/i,
];

const report = [];

/* Datos de la salida, todos comprobados en catamaran-costabrava.com.
   Sustituyen a la FAQ inventada que se retira más abajo. */
const FACTS = {
  es: { heading: 'La salida, en datos', label1: 'Salidas', value1: '11:00–15:00 · 15:00–19:00', label2: 'Precio', value2: '50 € por persona', label3: 'Incluye', value3: 'Barbacoa, 5 bebidas y DJ', label4: 'Aforo', value4: '146 plazas · mínimo 5' },
  ca: { heading: 'La sortida, en dades', label1: 'Sortides', value1: '11:00–15:00 · 15:00–19:00', label2: 'Preu', value2: '50 € per persona', label3: 'Inclou', value3: 'Barbacoa, 5 begudes i DJ', label4: 'Aforament', value4: '146 places · mínim 5' },
  en: { heading: 'The trip, in numbers', label1: 'Departures', value1: '11:00–15:00 · 15:00–19:00', label2: 'Price', value2: '50 € per person', label3: 'Included', value3: 'Barbecue, 5 drinks and DJ', label4: 'Capacity', value4: '146 seats · minimum 5' },
  de: { heading: 'Die Fahrt in Zahlen', label1: 'Abfahrten', value1: '11:00–15:00 · 15:00–19:00', label2: 'Preis', value2: '50 € pro Person', label3: 'Inklusive', value3: 'Barbecue, 5 Getränke und DJ', label4: 'Kapazität', value4: '146 Plätze · mindestens 5' },
  fr: { heading: 'La sortie en chiffres', label1: 'Départs', value1: '11:00–15:00 · 15:00–19:00', label2: 'Prix', value2: '50 € par personne', label3: 'Inclus', value3: 'Barbecue, 5 boissons et DJ', label4: 'Capacité', value4: '146 places · minimum 5' },
  it: { heading: 'La gita in numeri', label1: 'Partenze', value1: '11:00–15:00 · 15:00–19:00', label2: 'Prezzo', value2: '50 € a persona', label3: 'Incluso', value3: 'Barbecue, 5 bevande e DJ', label4: 'Capienza', value4: '146 posti · minimo 5' },
  nl: { heading: 'De tocht in cijfers', label1: 'Afvaarten', value1: '11:00–15:00 · 15:00–19:00', label2: 'Prijs', value2: '50 € per persoon', label3: 'Inbegrepen', value3: 'Barbecue, 5 drankjes en DJ', label4: 'Capaciteit', value4: '146 plaatsen · minimaal 5' },
  pt: { heading: 'A saída em números', label1: 'Partidas', value1: '11:00–15:00 · 15:00–19:00', label2: 'Preço', value2: '50 € por pessoa', label3: 'Incluído', value3: 'Churrasco, 5 bebidas e DJ', label4: 'Capacidade', value4: '146 lugares · mínimo 5' },
};

function isUnverifiedAnswer(text) {
  if (typeof text !== 'string') return false;
  return UNVERIFIED_FAQ.some(rx => rx.test(text));
}

for (const file of fs.readdirSync(LOCALES_DIR).filter(f => f.endsWith('.json'))) {
  const full = path.join(LOCALES_DIR, file);
  const data = JSON.parse(fs.readFileSync(full, 'utf8'));
  const changes = [];

  // 1. Reseñas con nombre y apellido: no hay consentimiento ni fuente.
  if (data.testimonials) {
    delete data.testimonials;
    changes.push('testimonios inventados eliminados');
  }

  // 2. Productos que el operador no vende.
  if (data.experiences && Array.isArray(data.experiences.items)) {
    const before = data.experiences.items.length;
    data.experiences.items = data.experiences.items.filter(
      item => !INVENTED_EXPERIENCE_IDS.includes(item.id)
    );
    if (data.experiences.items.length !== before) {
      changes.push(`experiencias inventadas eliminadas (${before} → ${data.experiences.items.length})`);
    }

    // 3. Datos del producto que sí existe.
    for (const item of data.experiences.items) {
      if (item.id === 'shared') {
        if (item.price !== VERIFIED_PRICE) {
          item.price = VERIFIED_PRICE;
          changes.push('precio corregido a 50 €');
        }
        if (item.duration !== VERIFIED_DURATION) {
          item.duration = VERIFIED_DURATION;
          changes.push('duración corregida a 4 h');
        }
        const kept = (item.highlights || []).filter(h => !FALSE_HIGHLIGHT.test(h));
        if (kept.length !== (item.highlights || []).length) {
          item.highlights = kept;
          changes.push('highlight "barbacoa opcional" eliminado');
        }
      }
    }
  }

  // 4. FAQ: fuera lo que no está respaldado por ninguna fuente del negocio.
  if (data.faq && Array.isArray(data.faq.items)) {
    const before = data.faq.items.length;
    data.faq.items = data.faq.items.filter(item => !isUnverifiedAnswer(item.a));
    if (data.faq.items.length !== before) {
      changes.push(`FAQ no verificadas eliminadas (${before} → ${data.faq.items.length})`);
    }
  }

  // 5. Embarques: se conservan los nombres reales; fuera direcciones, puntos
  //    de referencia y coordenadas que se habían rellenado sin fuente.
  if (data.boarding && Array.isArray(data.boarding.ports)) {
    let cleaned = 0;
    for (const port of data.boarding.ports) {
      for (const field of ['address', 'landmark', 'gps']) {
        if (port[field]) {
          delete port[field];
          cleaned++;
        }
      }
      if (port.schedule !== VERIFIED_SCHEDULE) {
        port.schedule = VERIFIED_SCHEDULE;
        cleaned++;
      }
    }
    if (cleaned) changes.push('embarques saneados (sin direcciones ni GPS sin fuente)');
  }

  if (changes.length) {
    // 6. Bloque de datos verificados que sustituye al contenido retirado.
    const code = file.replace('.json', '');
    if (FACTS[code]) {
      data.facts = FACTS[code];
      changes.push('bloque de datos verificados añadido');
    }

    report.push({ file, changes });
    if (!DRY) {
      fs.writeFileSync(full, JSON.stringify(data, null, 2) + '\n', 'utf8');
    }
  }
}

if (!report.length) {
  console.log('Sin cambios: los locales ya están saneados.');
} else {
  for (const entry of report) {
    console.log(`${DRY ? '[dry] ' : ''}${entry.file}`);
    for (const change of entry.changes) console.log(`  - ${change}`);
  }
}
