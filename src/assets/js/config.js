/* ==========================================================================
   Configuración de integración — Bluesail Costa Brava
   Los identificadores del motor de reservas los facilita el operador.
   Mientras estén vacíos, la web funciona igual y los botones "Reservar"
   llevan a WhatsApp con el mensaje ya redactado.
   ========================================================================== */

export const SITE_CONFIG = {
  fareharbor: {
    // Identificador de la empresa en FareHarbor (parte /embeds/book/<companyId>/).
    companyId: '',
    // Flujo opcional: si el operador usa uno concreto para este sitio.
    flowId: '',
    // Identificador de cada producto en FareHarbor.
    items: {
      shared: '',
      groups: '',
      schools: '',
    },
    scriptUrl: 'https://fareharbor.com/embeds/api/v1/?autolightframe=yes',
  },

  whatsapp: {
    phone: '34657852904',
    message: {
      es: 'Hola, quiero información y disponibilidad para una salida en catamarán.',
      ca: 'Hola, vull informació i disponibilitat per a una sortida en catamarà.',
      en: 'Hello, I would like information and availability for a catamaran trip.',
      de: 'Hallo, ich möchte Informationen und Verfügbarkeit für eine Katamaran-Tour.',
      fr: 'Bonjour, je souhaite des informations et des disponibilités pour une sortie en catamaran.',
      it: 'Buongiorno, vorrei informazioni e disponibilità per un\'uscita in catamarano.',
      nl: 'Hallo, ik wil graag informatie en beschikbaarheid voor een catamaranvaart.',
      pt: 'Olá, gostaria de informações e disponibilidade para uma saída de catamarã.',
    },
  },
};
