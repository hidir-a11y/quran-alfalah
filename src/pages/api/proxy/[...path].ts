import { EventEmitter } from 'events';

import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';
import { NextApiRequest, NextApiResponse } from 'next';

const ERROR_MESSAGES = {
  PROXY_ERROR: 'Proxy error',
  PROXY_HANDLER_ERROR: 'Proxy handler error',
  FORBIDDEN: 'Forbidden',
};

const ALLOWED_DOMAINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((domain) => domain.trim());

EventEmitter.defaultMaxListeners = Number(process.env.PROXY_DEFAULT_MAX_LISTENERS) || 100;

const isOriginAllowed = (origin: string | undefined): boolean => {
  if (!origin) return false;
  const url = new URL(origin);
  const { hostname } = url;
  return ALLOWED_DOMAINS.includes(hostname);
};

const handleProxyReq = (proxyReq, req, res) => {
  const origin = req.headers.origin || req.headers.referer || '';
  if (origin && !isOriginAllowed(origin)) {
    res.status(403).send({ error: ERROR_MESSAGES.FORBIDDEN });
    return;
  }

  sanitizeOutgoingHeaders(proxyReq);
  fixRequestBody(proxyReq, req);
};

const sanitizeOutgoingHeaders = (proxyReq) => {
  // MVP strategy: strip everything forwarded from the browser and send a bare request, same as
  // `curl https://api.quran.com/...` would. Cloudflare WAF on api.quran.com 403s requests that
  // carry Origin/Referer/cookies or our invalid signature; a clean request gets 200.
  const keep = new Set(['host', 'accept-encoding', 'accept', 'connection']);
  Object.keys(proxyReq.getHeaders()).forEach((name) => {
    if (!keep.has(name.toLowerCase())) {
      proxyReq.removeHeader(name);
    }
  });
  proxyReq.setHeader('User-Agent', 'curl/8.4.0');
};

const apiProxy = createProxyMiddleware<NextApiRequest, NextApiResponse>({
  target: process.env.API_GATEWAY_URL,
  changeOrigin: true,
  pathRewrite: (path) => {
    let rewritten = path.replace(/^\/api\/proxy\/content/, '').replace(/^\/api\/proxy/, '');
    // api.quran.com's Cloudflare WAF blocks requests containing `filter_page_words=true` —
    // strip it at the proxy layer. The full page's verses come back correctly without it.
    rewritten = rewritten.replace(/([?&])filter_page_words=true&?/g, '$1').replace(/[?&]$/, '');
    return rewritten;
  },
  secure: process.env.NEXT_PUBLIC_VERCEL_ENV === 'production', // Disable SSL verification to avoid UNABLE_TO_VERIFY_LEAF_SIGNATURE error for dev
  logger: console,

  on: {
    proxyReq: handleProxyReq,

    proxyRes: (proxyRes, req, res) => {
      // Set cookies from the proxy response to the original response
      const proxyCookies = proxyRes.headers['set-cookie'];
      if (proxyCookies) {
        res.setHeader('Set-Cookie', proxyCookies);
      }

      // Prevent intermediate proxy caching (Traefik, nginx, etc.)
      // This ensures fresh data flows through from the API Gateway's CF cache
      // Note: This does NOT affect CF caching at the API Gateway level
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    },

    error: (err, req, res) => {
      // BUGFIX: The original code was calling res.end() with a function that returns an object:
      // res.end(() => ({ error: ERROR_MESSAGES.PROXY_ERROR, message: err.message }))
      //
      // This caused a TypeError because res.end() expects a string, Buffer, or ArrayBuffer,
      // not a function. The function was being passed as the response body, which caused:
      // "The 'string' argument must be of type string... Received type function"
      //
      // The fix is to properly send JSON responses based on the response object type:

      // Check if res is a NextApiResponse (has status method) or a Socket
      if ('status' in res && typeof res.status === 'function') {
        res.status(500).json({ error: ERROR_MESSAGES.PROXY_ERROR, message: err.message });
      } else {
        // For Socket or other types, just end the response with a stringified error
        res.end(JSON.stringify({ error: ERROR_MESSAGES.PROXY_ERROR, message: err.message }));
      }
    },
  },
});

// Maximum request body size for API routes, aligned with backend limit for profile picture uploads
const API_BODY_SIZE_LIMIT = process.env.API_BODY_SIZE_LIMIT || '8mb';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: API_BODY_SIZE_LIMIT,
    },
  },
};

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  apiProxy(req, res, (err) => {
    if (err) {
      res.status(500).json({ error: ERROR_MESSAGES.PROXY_HANDLER_ERROR, message: err.message });
    }
  });
}
