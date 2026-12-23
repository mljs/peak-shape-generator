import { ROOT_PI_OVER_LN2 } from '../../../util/constants.ts';
import { getGaussianFactor } from '../gaussian/Gaussian.ts';
import { getLorentzianFactor } from '../lorentzian/Lorentzian.ts';

/**
 * Find the k factor for a pseudo-Voigt distribution such that the
 * enclosed area fraction equals `pTarget`.
 *
 * Uses a simple bisection search (with exponential bracketing) to
 * invert the pseudo-Voigt cumulative function. Special cases:
 * - mu === 1 -> reduces to the gaussian case
 * - mu === 0 -> reduces to the lorentzian case
 * @param pTarget - Target cumulative probability in (0,1)
 * @param mu - Gaussian fraction of the peak height in [0,1]
 * @param tol - Convergence tolerance
 * @param maxIter - Maximum number of bisection iterations
 * @returns the factor k that encloses the requested area fraction
 */
export function pseudoVoigtFindFactor(
  pTarget: number,
  mu: number,
  tol = 1e-9,
  maxIter = 200,
) {
  if (pTarget <= 0 || pTarget >= 1) {
    throw new RangeError('pTarget must be in (0,1)');
  }

  if (mu === 1) {
    return getGaussianFactor(pTarget);
  }
  if (mu === 0) {
    return getLorentzianFactor(pTarget);
  }

  // The component areas share a factor of fwhm / 2, which cancels.
  const gaussianArea = mu * ROOT_PI_OVER_LN2;
  const lorentzianArea = (1 - mu) * Math.PI;
  const gaussianFraction = gaussianArea / (gaussianArea + lorentzianArea);

  // bisection
  let lo = 0;
  let hi = 10;
  let it = 0;
  while (pPseudoVoigt(hi, gaussianFraction) < pTarget && it++ < 200) hi *= 2;
  for (let i = 0; i < maxIter; i++) {
    const mid = 0.5 * (lo + hi);
    const value = pPseudoVoigt(mid, gaussianFraction);
    if (Math.abs(value - pTarget) < tol) return mid;
    if (value < pTarget) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return 0.5 * (lo + hi);
}

function erf(x: number) {
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y =
    1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return sign * y;
}

const sqrtLn2 = Math.sqrt(Math.log(2));
function pGaussian(k: number) {
  return erf(k * sqrtLn2);
}
function pLorentz(k: number) {
  return (2 / Math.PI) * Math.atan(k);
}
function pPseudoVoigt(k: number, gaussianFraction: number) {
  return (1 - gaussianFraction) * pLorentz(k) + gaussianFraction * pGaussian(k);
}
