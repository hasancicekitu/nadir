// Which configuration this page runs (Task 8). Browser-independent.
//
//   BUILD === null (the repository's index.html)  -> null: production defaults and, on a local
//                                                    host with ?dev, the developer switches
//   BUILD.profile === 'beta' (tools/build-beta.mjs) -> the beta profile below; no URL parameter
//                                                    changes it and developer switches are off

import { BETA, RARITY } from '../config.js';

export function resolveProfile(build, beta = BETA, rarityConfig = RARITY) {
  if (!build || build.profile !== 'beta') return null;
  return {
    name: 'beta',
    label: beta.label,
    app: String(build.app ?? 'beta'),
    bankVersion: String(build.bank ?? 'staging'),
    bank: { name: beta.bank, baseUrl: build.bankUrl ?? rarityConfig.stagingBank },
    rarity: { mode: beta.rarity === 'experimental' ? 'experimental' : 'classic', dev: false },
    rarityUrl: build.rarityUrl ?? rarityConfig.dataset,
    selection: { mode: beta.selection === 'legacy' ? 'legacy' : 'balanced', dev: false, includeIneligible: false },
    analytics: beta.analytics,
    contact: beta.contact ?? null,
    retentionDays: beta.retentionDays ?? 180,
  };
}

/** Scoring version label for analytics: which scoring actually ran, with its dataset. */
export function scoringVersion(mode, datasetVersion) {
  return mode === 'experimental' && datasetVersion ? `experimental/${datasetVersion}/default-policy` : 'classic/editorial';
}
