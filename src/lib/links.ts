const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix an in-site path ("/partner/") with the deploy base. Always use this for internal links and public files. */
export const to = (path: string) => `${base}${path}`;

export const WHATSAPP_NUMBER = '918383848516';

/** Link that opens WhatsApp with a message ready to edit. Nothing is sent until the visitor presses send. */
export const whatsapp = (message: string) =>
  `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
