// Every /api response: never cached, never indexed.
export const onRequest = async (ctx) => {
  const res = await ctx.next();
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'no-store');
  out.headers.set('x-robots-tag', 'noindex, nofollow');
  return out;
};
