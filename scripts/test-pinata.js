const fs = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach((line) => {
    const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  });
}
const fetch = require('node-fetch');

async function main() {
  const jwt = process.env.PINATA_JWT;
  console.log('JWT loaded:', jwt ? `yes (${jwt.length} chars)` : 'NO');
  if (!jwt) process.exit(1);

  const res = await fetch('https://api.pinata.cloud/data/testAuthentication', {
    headers: { Authorization: `Bearer ${jwt}` }
  });
  const text = await res.text();
  console.log('Pinata auth:', res.status, text);
  process.exit(res.ok ? 0 : 1);
}
main().catch((e) => { console.error(e); process.exit(1); });
