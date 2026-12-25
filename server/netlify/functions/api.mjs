import handler from '../../dist/api.mjs';

export default handler;

export const config = {
  path: '/api/:action',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 40 },
};
