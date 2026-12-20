import { SITE_URL } from '@/lib/metadata';
import { CONTACT } from '@/lib/contact';

/**
 * Business structured data. Only facts that are actually true, matching the
 * Google Business Profile word for word (name, address, phone) and pointing at
 * it, so Google ties the site and the profile together. Logo stays omitted
 * until a real asset exists.
 */
export function OrganizationSchema({ description }: { description: string }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: 'Media Crew Production',
    alternateName: 'MediaCrew',
    url: SITE_URL,
    description,
    email: CONTACT.email,
    telephone: CONTACT.phones[0].e164,
    address: {
      '@type': 'PostalAddress',
      streetAddress: CONTACT.address.street,
      postalCode: CONTACT.address.postalCode,
      addressLocality: CONTACT.address.locality,
      addressRegion: CONTACT.address.region,
      addressCountry: CONTACT.address.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: CONTACT.maps.lat, longitude: CONTACT.maps.lng },
    hasMap: CONTACT.maps.url,
    sameAs: [CONTACT.instagram.url, CONTACT.maps.url],
    // logo intentionally omitted until a real asset exists — a 404'd logo
    // url in structured data is worse than none.
  };

  return (
    <script
      type="application/ld+json"
      // Server-rendered static JSON; not user input.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
