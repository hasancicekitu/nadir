// POST /api/collect: gameplay events from the beta (Cloudflare Pages Function).
import { handleCollect, safely } from '../../server/handler.js';

const handle = safely(handleCollect);
export const onRequest = (ctx) => handle(ctx.request, ctx.env);
