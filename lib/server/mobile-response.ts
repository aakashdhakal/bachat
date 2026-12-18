import { MobileError } from './mobile-validation';
export async function mobileResponse(work: () => Promise<unknown>) {
  try { return Response.json(await work(), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (e) { console.error('[mobileResponse Error]:', e);
    const conflict = (e as {code?: string})?.code === 'P2034';
    return Response.json({ error: e instanceof MobileError ? e.message : conflict ? 'Another change happened. Refresh and try again.' : 'Unable to complete the request.' }, { status: e instanceof MobileError ? e.status : conflict ? 409 : 500 });
  }
}
