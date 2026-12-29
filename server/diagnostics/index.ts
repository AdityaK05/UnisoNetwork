import { pathToFileURL } from 'node:url';
import testDatabase from './dbTest';
import testJWT from './jwtTest';

export default async function runAllTests() {
  let passed = true;
  for (const [name, check] of Object.entries({ DB: testDatabase, JWT: testJWT })) {
    const ok = await check().catch(() => false);
    console.log(`${name}: ${ok ? 'PASS' : 'FAIL'}`);
    if (!ok) passed = false;
  }
  return passed;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  runAllTests().then(passed => { process.exitCode = passed ? 0 : 1; });
}
