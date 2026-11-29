export const site = {
  name: 'Starports',
  url: 'https://starports.ai',
  title: 'Starports',
  description:
    'Starports is the global shipping and infrastructure company that moves cargo from any port on Earth to a launch pad. Ships, cranes, docks, trucks, fuel, and land at the Space Coast, Starbase Texas, and Starbase Louisiana.',
  ogDescription: 'Dock to orbit. We own the whole chain: ships, cranes, docks, trucks, fuel, and land.',
  email: 'contact@starports.ai',
};

/** A mail link that names the reader's route in the subject line */
export const mailTo = (subject?: string) =>
  subject ? `mailto:${site.email}?subject=${encodeURIComponent(subject)}` : `mailto:${site.email}`;
