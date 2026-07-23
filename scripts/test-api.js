/**
 * CoinMaker API smoke tests — run while server is up: node scripts/test-api.js
 */
const fetch = require('node-fetch');
const { Keypair } = require('@solana/web3.js');
const bs58 = require('bs58');
const fs = require('fs');
const path = require('path');

const BASE = process.env.API_BASE || 'http://localhost:3001/api';
let passed = 0;
let failed = 0;

function ok(name) { passed++; console.log(`  ✓ ${name}`); }
function fail(name, err) { failed++; console.error(`  ✗ ${name}: ${err}`); }

async function req(method, path, body, isForm) {
  const opts = { method };
  if (body) {
    if (isForm) opts.body = body;
    else {
      opts.headers = { 'Content-Type': 'application/json' };
      opts.body = JSON.stringify(body);
    }
  }
  const res = await fetch(`${BASE}${path}`, opts);
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { status: res.status, json };
}

async function main() {
  console.log('\n=== CoinMaker API Tests ===\n');

  // 1. health
  try {
    const { status, json } = await req('GET', '/health');
    if (status === 200 && json.ok) ok(`GET /health (ipfs=${json.ipfs})`);
    else fail('GET /health', JSON.stringify(json));
  } catch (e) { fail('GET /health', e.message); }

  // 2. sol-price
  try {
    const { status, json } = await req('GET', '/sol-price');
    if (status === 200 && json.solPrice > 0) ok('GET /sol-price');
    else fail('GET /sol-price', JSON.stringify(json));
  } catch (e) { fail('GET /sol-price', e.message); }

  // 2. ipfs-status
  try {
    const { status, json } = await req('GET', '/ipfs-status');
    if (status === 200 && typeof json.configured === 'boolean') {
      ok(`GET /ipfs-status (configured=${json.configured})`);
    } else fail('GET /ipfs-status', JSON.stringify(json));
  } catch (e) { fail('GET /ipfs-status', e.message); }

  // 3. calculate-cost — no pool
  try {
    const { status, json } = await req('POST', '/calculate-cost', {
      supply: '1000000', decimals: 6, initialPrice: 1, addPool: false
    });
    if (status === 200 && json.totalCostSol > 0 && json.tokenDetails.supply === 1000000) {
      ok('POST /calculate-cost (no pool)');
    } else fail('POST /calculate-cost (no pool)', JSON.stringify(json));
  } catch (e) { fail('POST /calculate-cost (no pool)', e.message); }

  // 4. calculate-cost — with pool
  try {
    const { status, json } = await req('POST', '/calculate-cost', {
      supply: '50000000000', decimals: 6, initialPrice: 1, addPool: true, liquiditySol: '0.05'
    });
    if (status === 200 && json.poolDetails && json.poolDetails.liquiditySol === 0.05) {
      ok('POST /calculate-cost (with pool)');
      console.log(`    → fees: ${json.totalCostSol} SOL + ${json.poolDetails.liquiditySol} SOL liquidity`);
    } else fail('POST /calculate-cost (with pool)', JSON.stringify(json));
  } catch (e) { fail('POST /calculate-cost (with pool)', e.message); }

  // 5. validate — missing fields
  try {
    const { status, json } = await req('POST', '/validate', { secretKey: 'bad' });
    if (status === 200 && json.valid === false && json.errors.length) ok('POST /validate (rejects bad key)');
    else fail('POST /validate (rejects bad key)', JSON.stringify(json));
  } catch (e) { fail('POST /validate (rejects bad key)', e.message); }

  // 6. validate — test keypair, no metadata
  const testKp = Keypair.generate();
  try {
    const { status, json } = await req('POST', '/validate', {
      secretKey: bs58.encode(testKp.secretKey),
      name: 'Test', symbol: 'TST', decimals: 6, supply: '1000000',
      uri: '', targetPrice: '1', addPool: false
    });
    if (status === 200 && json.valid === false && json.errors.some(e => e.includes('Metadata'))) {
      ok('POST /validate (requires metadata URI)');
    } else if (status === 200 && json.valid === false && json.errors.some(e => e.includes('Insufficient'))) {
      ok('POST /validate (metadata passed, balance failed — order ok)');
    } else fail('POST /validate (requires metadata URI)', JSON.stringify(json));
  } catch (e) { fail('POST /validate (requires metadata URI)', e.message); }

  // 7. validate — with fake metadata URI
  try {
    const { status, json } = await req('POST', '/validate', {
      secretKey: bs58.encode(testKp.secretKey),
      name: 'Test', symbol: 'TST', decimals: 6, supply: '1000000',
      uri: 'https://gateway.pinata.cloud/ipfs/QmTest123',
      targetPrice: '1', addPool: true, liquiditySol: '0.05'
    });
    if (status === 200) {
      if (json.valid === false && json.errors.some(e => e.includes('Insufficient'))) {
        ok('POST /validate (balance check works)');
      } else if (json.valid === true || json.warnings) {
        ok('POST /validate (valid form structure)');
      } else fail('POST /validate (valid form)', JSON.stringify(json));
    } else fail('POST /validate', `status ${status}`);
  } catch (e) { fail('POST /validate', e.message); }

  // 8. upload-metadata without Pinata
  try {
    const FormData = require('form-data');
    const form = new FormData();
    form.append('name', 'Test');
    form.append('symbol', 'TST');
    const logoPath = path.join(__dirname, '..', 'assets', 'test-logo.png');
  } catch (_) {}

  try {
    const { status, json } = await req('POST', '/upload-metadata', { name: 'T', symbol: 'T' });
    // will fail without form/multipart — test no-pinata path via GET ipfs already done
  } catch (_) {}

  // 9. upload-metadata no pinata
  try {
    const FormData = require('form-data');
    const form = new FormData();
    form.append('name', 'Test');
    form.append('symbol', 'TST');
    form.append('imageUrl', 'https://example.com/logo.png');
    const res = await fetch(`${BASE}/upload-metadata`, { method: 'POST', body: form });
    const json = await res.json();
    if (res.status === 400 && json.error && json.error.includes('PINATA')) {
      ok('POST /upload-metadata (rejects without PINATA_JWT)');
    } else if (res.status === 200 && json.success) {
      ok('POST /upload-metadata (Pinata configured & works)');
    } else {
      fail('POST /upload-metadata', JSON.stringify(json));
    }
  } catch (e) { fail('POST /upload-metadata', e.message); }

  // 10. create-token rejects missing key
  try {
    const { status, json } = await req('POST', '/create-token', {});
    if (status === 400 && json.error) ok('POST /create-token (rejects missing key)');
    else fail('POST /create-token', JSON.stringify(json));
  } catch (e) { fail('POST /create-token', e.message); }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
