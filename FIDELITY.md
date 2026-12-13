# FIDELITY.md — Catamaran Costa Brava

Registro de qué contenido se ha contrastado con las fuentes del propio operador y
qué queda por confirmar. Generado al sanear el proyecto el 2026-12-13.

Fuentes usadas: `catamaran-costabrava.com` y `despedidascostabrava.com`
(propiedad de Bluesail Costa Brava SL, CIF B-55098347).

## Retirado por no tener respaldo

| Qué | Dónde estaba | Por qué se retira |
|---|---|---|
| 6 reseñas con nombre, ciudad y valoración | `testimonials` en los 8 locales | No hay consentimiento ni fuente. Publicar reseñas inventadas es publicidad engañosa. |
| «Charter Privado — Desde 1.200 €» | `experiences.items[id=private]` | Producto y precio inexistentes en la oferta publicada. |
| «Sunset & Chill — Desde 65 €» | `experiences.items[id=sunset]` | Producto y precio inexistentes. |
| «Hasta 5.000 clientes satisfechos» | `testimonials.subtitle` | Cifra sin fuente. |
| «La barbacoa es opcional (+15 €)» | `experiences.highlights` | La barbacoa está incluida en todas las salidas (web del operador). |
| «No puedes llevar comida por normativa de capitanía» | FAQ | Norma inventada. |
| «Cancelación gratuita 48 h / 50 % de 24-48 h / sin reembolso <24 h» | FAQ | Política inventada. |
| «Rampa accesible en Playa Grande / baños no accesibles» | FAQ | Accesibilidad no verificada. |
| Direcciones postales, puntos de referencia y coordenadas GPS de los embarques | `boarding.ports[*]` | Se habían rellenado sin fuente. Se conservan los nombres reales de playa y el horario publicado. |

El script `scripts/fidelity-fix.cjs` aplica y documenta estos cambios; es
idempotente y acepta `--dry`.

## Corregido con dato verificado

| Campo | Antes | Ahora | Fuente |
|---|---|---|---|
| Precio de la salida compartida | «Desde 48 €» | `50 €` | «podéis pagar la totalidad de 50 €/tiquet» |
| Duración | «3 horas» | `4 h` | salidas 11:00–15:00 y 15:00–19:00 |
| Horario de embarque | «10:30 · 14:30 · 18:30» | `11:00–15:00 · 15:00–19:00` | web del operador |
| Bloque «La salida, en datos» | — | añadido | tiquet, aforo 146, mínimo 5, 5 bebidas, agua ilimitada, DJ |

## Sin verificar: no se publica como dato, se pregunta al cliente

1. **Eslora, manga, calado y palo del visor 3D.** El modelo es una recreación
   esquemática. El catamarán real tiene aforo 146, lo que no encaja con las medidas
   que mostraba el panel (12 m). O se dan las medidas reales o el panel se queda
   como «modelo representativo», nunca como ficha técnica.
2. **Precio del pack 13–24 personas y del parasailing.** No están publicados.
3. **Condiciones de reserva y cancelación.** No existen en ninguna de sus webs.
4. **Accesibilidad real** (rampa, baños, embarque con silla).
5. **Testimonios reales**, si el cliente quiere mostrar opiniones: hacen falta
   textos suyos con permiso de autor.

## Cómo volver a comprobar

```powershell
node scripts/fidelity-fix.cjs --dry   # muestra qué cambiaría
npm run build; npm run lint:css; npm run lint:js; npm run test:runtime
```
