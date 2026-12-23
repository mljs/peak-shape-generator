import { describe, expect, it } from 'vitest';

import { getGaussianFactor } from '../../gaussian/Gaussian.ts';
import { getLorentzianFactor } from '../../lorentzian/Lorentzian.ts';
import { PseudoVoigtTCH } from '../../pseudoVoigtTCH/PseudoVoigtTCH.ts';
import { PseudoVoigt, getPseudoVoigtFactor } from '../PseudoVoigt.ts';
import { pseudoVoigtFindFactor } from '../computeFactor.ts';

describe('pseudoVoigtFindFactor', () => {
  describe('input validation', () => {
    it.each([
      [-0.1, 0.5],
      [0, 0.5],
      [1, 0.5],
      [1.1, 0.5],
    ])('throws for invalid pTarget=%p', (pTarget, mu) => {
      expect(() => pseudoVoigtFindFactor(pTarget, mu)).toThrow(RangeError);
    });
  });

  describe('special mu behavior', () => {
    it('falls back to gaussian factor when mu === 1', () => {
      const pTarget = 0.5;

      expect(pseudoVoigtFindFactor(pTarget, 1)).toBeCloseTo(
        getGaussianFactor(pTarget),
        12,
      );
    });

    it('falls back to lorentzian factor when mu === 0', () => {
      const pTarget = 0.5;

      expect(pseudoVoigtFindFactor(pTarget, 0)).toBeCloseTo(
        getLorentzianFactor(pTarget),
        12,
      );
    });
  });

  describe('typical factor values', () => {
    it.each([
      [0.001, 0.25],
      [0.25, 0.5],
      [0.75, 0.75],
      [0.999, 0.5],
    ])(
      'returns a finite positive factor for pTarget=%p mu=%p',
      (pTarget, mu) => {
        const factor = pseudoVoigtFindFactor(pTarget, mu);

        expect(factor).toBeGreaterThan(0);
        expect(Number.isFinite(factor)).toBe(true);
      },
    );
  });
});

describe('getPseudoVoigtFactor', () => {
  // Reference factors solve (a * erf(k * sqrt(ln 2)) + 2 * atan(k)) / (a + pi)
  // for equal peak heights, where a = sqrt(pi / ln 2).
  it.each([
    [0.7, 1.29866707],
    [0.9, 3.7066358],
    [0.99, 37.93808705],
  ])('covers area %f for mu = 0.5', (area, expectedFactor) => {
    const shape = new PseudoVoigt({ fwhm: 1000, mu: 0.5 });
    const factor = shape.getFactor(area);
    const data = shape.getData({ factor });

    expect(data.reduce((sum, value) => sum + value, 0)).toBeCloseTo(area, 3);
    expect(factor).toBeCloseTo(expectedFactor, 5);
  });

  it('covers the requested area for a TCH-derived mu', () => {
    const shape = new PseudoVoigtTCH({ fwhmG: 1000, fwhmL: 1000 });
    const data = shape.getData({ factor: shape.getFactor(0.9) });

    expect(data.reduce((sum, value) => sum + value, 0)).toBeCloseTo(0.9, 3);
  });

  it('returns finite values for extreme mu values', () => {
    const f0 = getPseudoVoigtFactor(0.9, 0);
    const f1 = getPseudoVoigtFactor(0.9, 1);

    expect(Number.isFinite(f0)).toBe(true);
    expect(Number.isFinite(f1)).toBe(true);
    expect(f0).toBeGreaterThanOrEqual(0);
    expect(f1).toBeGreaterThanOrEqual(0);
  });
});
