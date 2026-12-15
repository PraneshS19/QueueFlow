import { writeFileSync } from 'node:fs';
const url = new URL(process.argv[2] || '');
if (url.protocol !== 'https:') throw Error('Provide the deployed HTTPS API origin.');
const config = {
  rewrites: [
    { source: '/api/:path*', destination: `${url.origin}/api/:path*` },
    { source: '/((?!api|assets|favicon.svg).*)', destination: '/index.html' },
  ],
  headers: [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    },
  ],
};
writeFileSync('apps/web/vercel.json', JSON.stringify(config, null, 2) + '\n');
console.info('Vercel API rewrite configured. Set VITE_SOCKET_URL to the same API HTTPS origin.');
