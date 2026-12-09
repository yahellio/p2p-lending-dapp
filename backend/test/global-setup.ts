import { execSync } from 'node:child_process';
import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';

export default function setup() {
  const { DATABASE_URL } = parse(readFileSync('.env.test'));
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL }, stdio: 'inherit' });
}
