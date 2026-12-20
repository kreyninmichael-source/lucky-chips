/* Lucky Chips: Prize Wheel logic (World 2). No screen code.
   The wheel has 20 equal segments; each risk level has its own multipliers (CONFIG.WHEEL.RISKS). */
import { CONFIG } from '../../config.js';
import { rng as sharedRng } from './rng.js';
import { mulDecimal } from './chips.js';

export const RISKS = ['low', 'medium', 'high'];
export const segments = risk => CONFIG.WHEEL.RISKS[RISKS.includes(risk) ? risk : CONFIG.WHEEL.DEFAULT_RISK];
export const spin = (risk, rng = sharedRng) => rng.int(segments(risk).length);
export const multiplierAt = (risk, i) => segments(risk)[i];
export const payout = (bet, risk, i) => mulDecimal(bet, multiplierAt(risk, i));
export const exactReturn = risk => segments(risk).reduce((a, b) => a + b, 0) / segments(risk).length;
