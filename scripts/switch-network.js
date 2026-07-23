// Switch between devnet and mainnet
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env');

const NETWORKS = {
  devnet: 'https://api.devnet.solana.com',
  mainnet: 'https://api.mainnet-beta.solana.com',
  'mainnet-helius': 'https://mainnet.helius-rpc.com/?api-key=YOUR_KEY',
  'mainnet-quicknode': 'https://YOUR_ENDPOINT.quiknode.pro/YOUR_KEY/'
};

const network = process.argv[2];

if (!network || !['devnet', 'mainnet'].includes(network)) {
  console.log('\n🌐 Network Switcher\n');
  console.log('Usage: node scripts/switch-network.js [devnet|mainnet]\n');
  console.log('Examples:');
  console.log('  npm run switch:devnet   - Switch to devnet (free testing)');
  console.log('  npm run switch:mainnet  - Switch to mainnet (real SOL)\n');
  console.log('Current networks:');
  console.log('  Devnet:  ', NETWORKS.devnet, '(FREE)');
  console.log('  Mainnet: ', NETWORKS.mainnet, '(COSTS REAL SOL)');
  console.log('\n💡 Tip: Always test on devnet first!\n');
  process.exit(1);
}

if (!fs.existsSync(envPath)) {
  console.error('❌ .env file not found!');
  console.log('Create .env file first from .env.example');
  process.exit(1);
}

let envContent = fs.readFileSync(envPath, 'utf8');
const lines = envContent.split('\n');
let updated = false;

const newRpc = NETWORKS[network];

for (let i = 0; i < lines.length; i++) {
  if (lines[i].trim().startsWith('SOLANA_RPC=') && !lines[i].trim().startsWith('#')) {
    lines[i] = `SOLANA_RPC=${newRpc}`;
    updated = true;
    break;
  }
}

if (!updated) {
  // Add if not exists
  lines.push(`SOLANA_RPC=${newRpc}`);
}

fs.writeFileSync(envPath, lines.join('\n'));

console.log(`\n✅ Network switched to: ${network.toUpperCase()}`);
console.log(`   RPC: ${newRpc}\n`);

if (network === 'devnet') {
  console.log('🎉 Devnet selected - FREE testing!');
  console.log('\n📝 Next steps:');
  console.log('   1. Get free SOL: https://faucet.solana.com');
  console.log('   2. Restart server: npm run server');
  console.log('   3. Create tokens for FREE!\n');
  console.log('💡 Check tokens on Solscan Devnet:');
  console.log('   https://solscan.io/?cluster=devnet\n');
} else {
  console.log('⚠️  Mainnet selected - COSTS REAL SOL');
  console.log('\n📝 Next steps:');
  console.log('   1. Ensure wallet has enough SOL (0.05+ recommended)');
  console.log('   2. Restart server: npm run server');
  console.log('   3. Create real tokens (costs SOL)\n');
  console.log('💰 Costs:');
  console.log('   - Token creation: ~0.02-0.05 SOL');
  console.log('   - Pool creation: 0.5-2 SOL (manual via Raydium)\n');
}

console.log('🔄 Remember to restart the server!\n');
