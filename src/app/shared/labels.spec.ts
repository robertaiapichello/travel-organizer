import {
  deleteDestinationLabel,
  deleteDestinationMessage,
  deleteTripMessage,
  destinationsLabel,
  editDestinationLabel,
} from './labels';

describe('destination labels', () => {
  it('uses singular and plural forms of "destinazione"', () => {
    expect(destinationsLabel(0)).toBe('0 destinazioni');
    expect(destinationsLabel(1)).toBe('1 destinazione');
    expect(destinationsLabel(3)).toBe('3 destinazioni');
  });

  it('names the destination in button labels and confirmation messages', () => {
    expect(editDestinationLabel('Bari', 'Lisbona')).toBe('Modifica destinazione Bari → Lisbona');
    expect(deleteDestinationLabel('Bari', 'Lisbona')).toBe('Elimina destinazione Bari → Lisbona');
    expect(deleteDestinationMessage('Bari', 'Lisbona')).toBe(
      'Bari → Lisbona verrà eliminata definitivamente.',
    );
    expect(deleteTripMessage('Estate')).toBe(
      '"Estate" e tutte le sue destinazioni verranno eliminati definitivamente.',
    );
  });
});
