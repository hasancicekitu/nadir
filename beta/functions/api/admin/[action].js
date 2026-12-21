// Owner-only statistics and export: /api/admin/<action>, Authorization: Bearer <ADMIN_TOKEN>.
import { handleAdmin, safely } from '../../../server/handler.js';

const handle = safely(handleAdmin);
export const onRequest = (ctx) => handle(ctx.request, ctx.env, String(ctx.params.action ?? ''));
