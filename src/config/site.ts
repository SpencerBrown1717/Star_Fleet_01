export const site = {
  name: 'Starports',
  url: 'https://starports.ai',
  title: 'Starports',
  description:
    'Starports is the global shipping and infrastructure company that moves cargo from any port on Earth to a launch pad. Ships, cranes, docks, trucks, fuel, and land at the Space Coast, Starbase Texas, and Starbase Louisiana.',
  ogDescription: 'Dock to orbit. We own the whole chain: ships, cranes, docks, trucks, fuel, and land.',
  /** Formspark form id. Keep the placeholder until the live id is set. */
  formId: 'Y51neLIsW',
};

/** Where the contact form posts. Formspark then emails the form's notification address. */
export const formAction = `https://submit-form.com/${site.formId}`;
