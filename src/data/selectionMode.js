// Which question selection the session uses (Task 7). Browser-independent: takes the URL parts.
//
//   production bank           -> SELECTION.mode ('legacy' until Task 8 approval)
//   ?dev&bank=staging (local) -> SELECTION.stagingMode ('balanced')
//   ?dev&selection=legacy|balanced (local) overrides both
//   ?dev&rotation=all (local)  also draws rotation-ineligible questions (developer testing)
// Players never see the switch: without ?dev on a local host only SELECTION.mode applies.

import { resolveRarityMode } from './experimentalRarity.js';

export function resolveSelection(selectionConfig, rarityConfig, { search = '', hostname = '', bankName = 'production' } = {}) {
  const { dev } = resolveRarityMode(rarityConfig, { search, hostname });
  const params = new URLSearchParams(search);
  const ok = (m) => (m === 'legacy' || m === 'balanced' ? m : null);
  let mode = ok(selectionConfig.mode) ?? 'legacy';
  if (bankName === 'staging' && ok(selectionConfig.stagingMode)) mode = selectionConfig.stagingMode;
  if (dev && selectionConfig.devSwitch && ok(params.get('selection'))) mode = params.get('selection');
  const includeIneligible = dev && selectionConfig.devSwitch && params.get('rotation') === 'all';
  return { mode, dev, includeIneligible };
}
