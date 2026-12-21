// POST /api/feedback: a player's voluntary report (missing answer or unfair score).
import { handleFeedback, safely } from '../../server/handler.js';

const handle = safely(handleFeedback);
export const onRequest = (ctx) => handle(ctx.request, ctx.env);
