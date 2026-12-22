const defaultPrice = parseInt(process.env.DEFAULT_NIGHT_PRICE, 10) || 50000;
const whatsappNumber = (process.env.CABIN_WHATSAPP || '56912345678').replace(/\D/g, '');

function buildGalleryItem(base, ext, alt, title, description, widths = [480, 800, 1200]) {
  return {
    base,
    src: `/img/${base}.webp`,
    fallback: `/img/${base}.${ext}`,
    avifSrcset: widths.map((w) => `/img/${base}-${w}w.avif ${w}w`).join(', '),
    webpSrcset: widths.map((w) => `/img/${base}-${w}w.webp ${w}w`).join(', '),
    alt,
    title,
    description
  };
}

module.exports = {
  name: 'Cabaña Pino Huacho',
  tagline: 'Descanso Natural en el Corazón de la Araucanía',
  location: 'Pino Huacho, IX Región de la Araucanía, Chile',
  shortLocation: 'Pino Huacho, IX Región',
  timezone: process.env.TZ || 'America/Santiago',
  maxGuests: 5,
  bedrooms: 2,
  bedroomsDetail: '2 (1 cama matrimonial, 1 cama individual + litera)',
  bathrooms: '1 completo',
  areaSqm: 50,
  checkInTime: '15:00 hrs',
  checkOutTime: '11:00 hrs',
  defaultPrice,
  currency: 'CLP',
  contact: {
    email: process.env.CABIN_EMAIL || 'info@pinohuacho.cl',
    notifyEmail: process.env.ADMIN_NOTIFY_EMAIL || process.env.SMTP_USER || process.env.EMAIL_USER || '',
    phone: process.env.CABIN_PHONE || '+56 9 1234 5678',
    whatsapp: whatsappNumber,
    whatsappUrl: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent('Hola, quiero consultar por disponibilidad en Cabaña Pino Huacho.')}`,
    mapsUrl: process.env.CABIN_MAPS_URL || 'https://www.google.com/maps/search/?api=1&query=Pino+Huacho+Araucania+Chile',
    facebookUrl: process.env.CABIN_FACEBOOK_URL || '',
    instagramUrl: process.env.CABIN_INSTAGRAM_URL || ''
  },
  siteUrl: (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  features: [
    {
      icon: 'home',
      title: 'Capacidad para 5 personas',
      description: '2 habitaciones cómodas (1 cama matrimonial, 1 individual + litera)'
    },
    {
      icon: 'wifi',
      title: 'Wi-Fi gratuito',
      description: 'Internet estable para mantenerte conectado cuando lo necesites'
    },
    {
      icon: 'car',
      title: 'Estacionamiento privado',
      description: 'Espacio seguro dentro del recinto para tu vehículo'
    },
    {
      icon: 'flame',
      title: 'Calefacción a leña',
      description: 'Ambiente cálido y acogedor durante todo el año'
    },
    {
      icon: 'utensils',
      title: 'Cocina equipada',
      description: 'Todo lo necesario para preparar tus comidas favoritas'
    },
    {
      icon: 'tree-pine',
      title: 'Entorno natural',
      description: 'Rodeada de bosques nativos y paisajes únicos de la Araucanía'
    }
  ],
  gallery: [
    buildGalleryItem(
      'portada',
      'jpg',
      'Vista exterior de Cabaña Pino Huacho',
      'Arquitectura Natural',
      'Perfecta integración con el entorno boscoso de Pino Huacho',
      [640, 1024, 1600]
    ),
    buildGalleryItem(
      'balcon',
      'jpg',
      'Balcón y vista interior acogedora de la cabaña',
      'Terraza y Vista',
      'Espacios cálidos y confortables con vista directa a la naturaleza'
    ),
    buildGalleryItem(
      'comedor',
      'png',
      'Comedor y cocina equipada de la cabaña',
      'Comedor y Cocina Equipada',
      'Todo lo necesario para compartir y preparar tus comidas'
    ),
    buildGalleryItem(
      'paisaje',
      'png',
      'Paisaje natural circundante en la Araucanía',
      'Paisajes Únicos',
      'Naturaleza virgen y vistas panorámicas a tu alrededor'
    ),
    buildGalleryItem(
      'IMG_20200211_194220',
      'jpg',
      'Detalle interior de la cabaña',
      'Espacios Acogedores',
      'Terminaciones en madera que invitan al descanso'
    ),
    buildGalleryItem(
      'IMG_20200211_194317',
      'jpg',
      'Ambiente y entorno de Cabaña Pino Huacho',
      'Entorno Familiar',
      'Tranquilidad y aire puro cerca de Lican Ray y Coñaripe'
    )
  ]
};
