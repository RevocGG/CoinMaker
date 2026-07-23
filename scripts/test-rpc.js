// Test Solana RPC connection
const fs = require('fs');
const path = require('path');
const { Connection } = require('@solana/web3.js');

// Load .env
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach((line) => {
    const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
}

const RPC_ENDPOINTS = [
  process.env.SOLANA_RPC,
  'https://solana-mainnet.rpc.extrnode.com',
  'https://solana.public-rpc.com',
  'https://api.mainnet-beta.solana.com',
  'https://rpc.ankr.com/solana'
].filter(Boolean);

async function testRPC(url) {
  const connection = new Connection(url, {
    commitment: 'confirmed',
    confirmTransactionInitialTimeout: 10000
  });
  
  const startTime = Date.now();
  try {
    const [version, slot, blockHeight] = await Promise.all([
      connection.getVersion(),
      connection.getSlot(),
      connection.getBlockHeight()
    ]);
    const latency = Date.now() - startTime;
    
    return {
      success: true,
      url,
      version: version['solana-core'],
      slot,
      blockHeight,
      latency: `${latency}ms`,
      rating: latency < 500 ? '🟢 Fast' : latency < 1500 ? '🟡 OK' : '🔴 Slow'
    };
  } catch (err) {
    return {
      success: false,
      url,
      error: err.message,
      rating: '❌ Failed'
    };
  }
}

async function testAllRPCs() {
  console.log('\n🧪 Testing Solana RPC Endpoints...\n');
  console.log('This will test connection speed and availability.\n');
  
  const results = [];
  for (const rpc of RPC_ENDPOINTS) {
    console.log(`Testing: ${rpc}`);
    const result = await testRPC(rpc);
    results.push(result);
    
    if (result.success) {
      console.log(`  ✅ ${result.rating} - Latency: ${result.latency}`);
      console.log(`     Version: ${result.version}, Slot: ${result.slot}`);
    } else {
      console.log(`  ❌ Failed - ${result.error}`);
    }
    console.log('');
  }
  
  // Summary
  console.log('\n📊 Summary:\n');
  const working = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  
  console.log(`✅ Working: ${working.length}/${results.length}`);
  console.log(`❌ Failed: ${failed.length}/${results.length}\n`);
  
  if (working.length > 0) {
    console.log('🚀 Recommended RPCs (sorted by speed):\n');
    working
      .sort((a, b) => parseInt(a.latency) - parseInt(b.latency))
      .forEach((r, i) => {
        console.log(`${i + 1}. ${r.url}`);
        console.log(`   ${r.rating} - ${r.latency} latency`);
        if (i === 0) {
          console.log(`   👉 Use this one in your .env file!\n`);
        } else {
          console.log('');
        }
      });
    
    // Show .env suggestion
    const fastest = working[0];
    console.log('💡 Update your .env file:');
    console.log(`   SOLANA_RPC=${fastest.url}\n`);
    
  } else {
    console.log('⚠️  All RPCs failed. Possible issues:');
    console.log('   1. Internet connection problem');
    console.log('   2. Firewall blocking connections');
    console.log('   3. RPCs are temporarily down');
    console.log('\n💡 Solutions:');
    console.log('   1. Check your internet connection');
    console.log('   2. Try again in a few minutes');
    console.log('   3. Get a free premium RPC key:');
    console.log('      - Helius: https://helius.dev (free tier)');
    console.log('      - QuickNode: https://quicknode.com (free trial)');
    console.log('      - Alchemy: https://alchemy.com (free tier)\n');
  }
}

testAllRPCs().catch(console.error);
