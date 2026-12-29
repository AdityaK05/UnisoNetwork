import { pathToFileURL } from 'node:url';
import jwt from 'jsonwebtoken';

export default async function testJWT() {
  const secret = process.env.JWT_SECRET;
  if (!secret) return false;
  try {
    const audience = 'diagnostics';
    const token = jwt.sign({}, secret, { audience, expiresIn: '10s' });
    jwt.verify(token, secret, { audience, algorithms: ['HS256'] });
    return true;
  } catch {
    return false;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  testJWT().then(passed => { process.exitCode = passed ? 0 : 1; });
}
