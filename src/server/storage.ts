import 'server-only';
import { Files } from 'files-sdk';
import { neon } from 'files-sdk/neon';
import { requireEnv } from './env';

/** Private bucket declared in neon.ts. Slips are read only through short presigned URLs. */
export const UPLOADS_BUCKET = 'uploads';

export function getFiles(): Files {
  return new Files({
    adapter: neon({
      bucket: UPLOADS_BUCKET,
      // Explicit values: Workers has no AWS credential chain, only env vars.
      endpoint: requireEnv('AWS_ENDPOINT_URL_S3'),
      region: process.env.AWS_REGION,
      accessKeyId: requireEnv('AWS_ACCESS_KEY_ID'),
      secretAccessKey: requireEnv('AWS_SECRET_ACCESS_KEY'),
    }),
  });
}
