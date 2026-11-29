import type { DriveImage } from './types';
import { parseSheet, type ParsedSheet } from './sheet';

/**
 * Demo data in exactly the shape the real Drive + Sheet produce, so the same
 * code path is exercised. Images live in /public/mock (ids are "mock-<file>").
 */
export const MOCK_IMAGES: DriveImage[] = [
  { id: 'mock-harbour-at-dusk', name: 'Harbour at Dusk.jpg', modifiedTime: '2026-10-01T10:00:00Z', createdTime: '2026-10-01T10:00:00Z', width: 1600, height: 1000 },
  { id: 'mock-red-field', name: 'Red Field.jpg', modifiedTime: '2026-09-12T10:00:00Z', createdTime: '2026-09-12T10:00:00Z', width: 1000, height: 1300 },
  { id: 'mock-quiet-water', name: 'Quiet Water.jpg', modifiedTime: '2026-08-03T10:00:00Z', createdTime: '2026-08-03T10:00:00Z', width: 1200, height: 1200 },
  { id: 'mock-orchard-light', name: 'Orchard Light.jpg', modifiedTime: '2026-07-21T10:00:00Z', createdTime: '2026-07-21T10:00:00Z', width: 1000, height: 1400 },
  { id: 'mock-night-train', name: 'Night Train.jpg', modifiedTime: '2026-06-02T10:00:00Z', createdTime: '2026-06-02T10:00:00Z', width: 1700, height: 900 },
  { id: 'mock-salt-and-ochre', name: 'Salt and Ochre.jpg', modifiedTime: '2026-05-10T10:00:00Z', createdTime: '2026-05-10T10:00:00Z', width: 1100, height: 1400 },
  // An image with no sheet rows yet: stays hidden, like a freshly dropped file.
  { id: 'mock-unlisted', name: 'Not Listed Yet.jpg', modifiedTime: '2026-10-20T10:00:00Z', createdTime: '2026-10-20T10:00:00Z', width: 1000, height: 1000 },
];

const SHEET: string[][] = [
  ['Product', 'Description', 'Medium', 'Size', 'Price CAD', 'Price USD', 'Stock', 'Year', 'Series', 'Active'],
  ['Harbour at Dusk', 'Oil on linen. The last light catching the masts while the water goes violet.', 'Original canvas', '36 x 24 in', '1800', '1300', '1', '2026', 'Coast', 'TRUE'],
  ['Harbour at Dusk', '', 'Canvas print', '24 x 16 in', '220', '160', '', '', '', 'TRUE'],
  ['Harbour at Dusk', '', 'Canvas print', '36 x 24 in', '390', '290', '', '', '', 'TRUE'],
  ['Harbour at Dusk', '', 'Photo print', '12 x 8 in', '60', '45', '', '', '', 'TRUE'],
  ['Red Field', 'Acrylic on panel. A field after the harvest, scraped back to the ground colour.', 'Original canvas', '24 x 30 in', '1200', '870', '0', '2026', 'Fields', 'TRUE'],
  ['Red Field', '', 'Canvas print', '16 x 20 in', '180', '130', '', '', '', 'TRUE'],
  ['Red Field', '', 'Photo print', '8 x 10 in', '45', '33', '', '', '', 'TRUE'],
  ['Quiet Water', 'Oil on canvas. A still pond on a windless morning.', 'Original canvas', '30 x 30 in', '1500', '1090', '1', '2026', 'Coast', 'TRUE'],
  ['Quiet Water', '', 'Photo print', '10 x 10 in', '50', '36', '', '', '', 'TRUE'],
  ['Quiet Water', '', 'Canvas print', '20 x 20 in', '210', '150', '', '', '', 'TRUE'],
  ['Orchard Light', 'Oil on linen. Afternoon sun through the rows, painted in one sitting.', 'Original canvas', '24 x 34 in', '1650', '1190', '1', '2025', 'Fields', 'TRUE'],
  ['Orchard Light', '', 'Canvas print', '18 x 25 in', '240', '175', '', '', '', 'TRUE'],
  ['Night Train', 'Gouache and ink on paper. Lit windows crossing a dark plain.', 'Original on paper', '30 x 16 in', '900', '650', '1', '2025', '', 'TRUE'],
  ['Night Train', '', 'Photo print', '15 x 8 in', '55', '40', '', '', '', 'TRUE'],
  ['Salt and Ochre', 'Mixed media on canvas. Tidal flats, salt crust and iron-rich mud.', 'Canvas print', '22 x 28 in', '260', '190', '', '2024', 'Coast', 'TRUE'],
  ['Salt and Ochre', '', 'Photo print', '11 x 14 in', '70', '51', '', '', '', 'TRUE'],
  // Row for an image that does not exist, and a hidden row; both are skipped with a warning / silently.
  ['Missing Painting', 'No image in the folder', 'Photo print', '8 x 10 in', '45', '33', '', '', '', 'TRUE'],
  ['Salt and Ochre', '', 'Photo print', '5 x 7 in', '30', '22', '', '', '', 'FALSE'],
];

export function mockSheet(): ParsedSheet {
  return parseSheet(SHEET);
}
