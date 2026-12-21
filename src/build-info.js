// Build stamp. In the repository this is null: the page runs the production configuration
// (src/config.js). `node tools/build-beta.mjs` replaces this file in the beta build output with
// { profile: 'beta', app, bank, bankUrl, rarityUrl, builtAt, commit }.
export const BUILD = null;
