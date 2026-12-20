/**
 * The single source of truth for MediaCrew's contact details. Every surface
 * (contact page, footer, floating dock, organization schema, home CTA) reads
 * from here so the numbers and address never drift apart.
 */
export const CONTACT = {
  email: 'info@mediacrewpro.com',
  phones: [{ display: '0535 068 55 57', e164: '+905350685557' }],
  instagram: {
    handle: '@mediacrew.production',
    url: 'https://www.instagram.com/mediacrew.production/',
  },
  /** Exactly as on the Google Business Profile, so the two always match. */
  address: {
    street: 'Gençlik Mahallesi 1315. Sokak No:11',
    postalCode: '07100',
    locality: 'Muratpaşa',
    region: 'Antalya',
    country: 'TR',
    display: 'Gençlik Mahallesi 1315. Sokak No:11, 07100 Muratpaşa/Antalya',
  },
  /** The Google Business Profile ("Media Crew Production") on Google Maps. */
  maps: {
    url: 'https://maps.google.com/?cid=17710610793184926793',
    lat: 36.8783236,
    lng: 30.709262,
  },
} as const;
