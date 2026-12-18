/**
 * NEA (Nepal Electricity Authority) Billing Client Helper
 * Supports direct fetch, custom forwarder URL, and HTTP/SOCKS proxy via environment variables.
 */

export async function fetchNeaBilling(formData: URLSearchParams): Promise<Response> {
  // If a custom forwarder URL is set in Vercel environment variables
  // (e.g. NEA_API_URL or NEA_CUSTOM_FORWARDER_URL=https://my-proxy.domain.com/nea)
  const customUrl = process.env.NEA_API_URL || process.env.NEA_CUSTOM_FORWARDER_URL;
  const targetUrl = customUrl || 'https://www.neabilling.com/viewonline/viewonlineresult/';

  const headers: Record<string, string> = {
    'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'accept-language': 'en-US,en;q=0.6',
    'cache-control': 'no-cache',
    'content-type': 'application/x-www-form-urlencoded',
    'origin': 'https://www.neabilling.com',
    'pragma': 'no-cache',
    'priority': 'u=0, i',
    'referer': 'https://www.neabilling.com/viewonline/',
    'upgrade-insecure-requests': '1',
    'user-agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36'
  };

  // Check for proxy environment variables (e.g. NEPAL_PROXY_URL=http://proxy-ip:port or http://user:pass@proxy-ip:port)
  let proxyUrl = (process.env.NEPAL_PROXY_URL || process.env.HTTP_PROXY || process.env.HTTPS_PROXY || '').trim();

  const fetchOptions: any = {
    method: 'POST',
    headers,
    body: formData.toString()
  };

  if (proxyUrl) {
    try {
      // Auto-prefix protocol if missing (e.g. '103.10.20.30:8080' -> 'http://103.10.20.30:8080')
      if (!/^https?:\/\//i.test(proxyUrl) && !/^socks5?:\/\//i.test(proxyUrl)) {
        proxyUrl = `http://${proxyUrl}`;
      }

      const { ProxyAgent } = await import('undici');
      fetchOptions.dispatcher = new ProxyAgent(proxyUrl);
    } catch (e) {
      console.warn('Could not initialize ProxyAgent for NEA request:', e);
    }
  }

  return fetch(targetUrl, fetchOptions);
}
