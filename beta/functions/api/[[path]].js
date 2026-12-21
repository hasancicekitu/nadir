// Any other /api path: a JSON 404 (instead of the static site's fallback page).
import { json } from '../../server/handler.js';

export const onRequest = () => json(404, { ok: false, error: 'not-found' });
