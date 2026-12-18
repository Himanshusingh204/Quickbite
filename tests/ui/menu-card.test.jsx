import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MenuCard } from '../../src/components/MenuCard.jsx';

const dish = { id: 'paneer-tikka', name: 'Paneer Tikka', category: 'snacks', price: 240,
  description: 'Paneer grilled in the tandoor.', image: '', popular: true, available: true };

describe('MenuCard', () => {
  it('links the dish name to its page and shows the price', () => {
    const html = renderToStaticMarkup(<MenuCard item={dish} />);
    expect(html).toContain('href="#dish/paneer-tikka"');
    expect(html).toContain('₹240');
    expect(html).toContain('Popular');
  });

  it('links both the image and the name to the dish page', () => {
    const html = renderToStaticMarkup(<MenuCard item={dish} />);
    expect(html.split('href="#dish/paneer-tikka"').length - 1).toBe(2);
  });

  it('marks a sold-out dish and hides the popular badge', () => {
    const html = renderToStaticMarkup(<MenuCard item={{ ...dish, available: false }} />);
    expect(html).toContain('Sold out today');
    expect(html).not.toContain('>Popular<');
  });

  it('uses the category placeholder when there is no image', () => {
    const html = renderToStaticMarkup(<MenuCard item={dish} />);
    expect(html).toContain('/placeholders/snacks.svg');
  });
});
