import { describe, expect, it } from 'vitest';
import { previousPeriod, supportPeriod, supportValidUntil, tierFromPaid } from './support';

describe('apoio', () => {
  it.each([
    [0, null],
    [499, null],
    [500, 'truque'],
    [999, 'truque'],
    [1000, 'misseis'],
    [1999, 'misseis'],
    [2000, 'bola_de_fogo'],
    [4999, 'bola_de_fogo'],
    [5000, 'desejo'],
    [15000, 'desejo'],
  ] as const)('%i centavos → %s', (cents, tier) => {
    expect(tierFromPaid(cents)).toBe(tier);
  });

  it('o mês é o de Brasília: 1h UTC do dia 1º ainda é o mês anterior', () => {
    expect(supportPeriod(new Date('2027-01-01T01:00:00Z'))).toBe('2026-12');
    expect(supportPeriod(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01');
  });

  it('vale até o fim do dia 5 do mês seguinte, também na virada do ano', () => {
    expect(supportValidUntil('2026-12').toISOString()).toBe('2027-01-06T03:00:00.000Z');
    expect(supportValidUntil('2027-02').toISOString()).toBe('2027-03-06T03:00:00.000Z');
  });

  it('mês anterior', () => {
    expect(previousPeriod('2027-01')).toBe('2026-12');
    expect(previousPeriod('2026-12')).toBe('2026-11');
  });
});
