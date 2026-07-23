const fs = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach((line) => {
    const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
}

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const bs58 = require('bs58');

const { Connection, PublicKey, Keypair, SystemProgram, Transaction, LAMPORTS_PER_SOL, sendAndConfirmTransaction, ComputeBudgetProgram } = require('@solana/web3.js');
const { createInitializeMintInstruction, getMinimumBalanceForRentExemptMint, MINT_SIZE, TOKEN_PROGRAM_ID, createAssociatedTokenAccountInstruction, getAssociatedTokenAddress, createMintToInstruction, getAssociatedTokenAddressSync, createSyncNativeInstruction, NATIVE_MINT, createSetAuthorityInstruction, AuthorityType } = require('@solana/spl-token');
const { pinataConfigured, uploadTokenMetadata } = require('./ipfs');

const { createUmi } = require('@metaplex-foundation/umi-bundle-defaults');
const { createV1 } = require('@metaplex-foundation/mpl-token-metadata');
const { publicKey, createSignerFromKeypair, signerIdentity, percentAmount } = require('@metaplex-foundation/umi');
const umiPublicKey = publicKey;

const { Raydium, TxVersion } = require('@raydium-io/raydium-sdk-v2');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const RPC_URL = process.env.SOLANA_RPC || 'https://solana-mainnet.rpc.extrnode.com';

// Fallback RPCs if primary fails
const FALLBACK_RPCS = [
  'https://solana-mainnet.rpc.extrnode.com',
  'https://solana.public-rpc.com',
  'https://api.mainnet-beta.solana.com',
  'https://rpc.ankr.com/solana'
];

// Create connection with retry
function createConnectionWithRetry(rpcUrl) {
  return new Connection(rpcUrl, {
    commitment: 'confirmed',
    confirmTransactionInitialTimeout: 60000,
    httpHeaders: { 'Content-Type': 'application/json' }
  });
}

const connection = createConnectionWithRetry(RPC_URL);
console.log('RPC:', RPC_URL);

// Test RPC connection
async function testRPCConnection() {
  try {
    const version = await connection.getVersion();
    console.log('✅ RPC connected, version:', version['solana-core']);
    return true;
  } catch (err) {
    console.error('❌ RPC connection failed:', err.message);
    console.log('💡 Try a different RPC in your .env file');
    return false;
  }
}

// Run test on startup
testRPCConnection();

const WSOL_MINT = new PublicKey('So11111111111111111111111111111111111111112');
const RAYDIUM_AMM_V4 = new PublicKey('675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8');
const OPENBOOK_PROGRAM = new PublicKey('srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX');

// Helper: Send transaction with retry
async function sendTransactionWithRetry(transaction, signers, maxRetries = 3) {
  let lastError;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const sig = await sendAndConfirmTransaction(
        connection, 
        transaction, 
        signers, 
        { 
          commitment: 'confirmed',
          skipPreflight: false,
          maxRetries: 3
        }
      );
      return sig;
    } catch (err) {
      lastError = err;
      console.log(`Transaction attempt ${i + 1}/${maxRetries} failed:`, err.message);
      
      // If it's a network error, wait before retry
      if (err.message.includes('fetch failed') || err.message.includes('blockhash')) {
        console.log(`Waiting 2 seconds before retry...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      } else {
        // For other errors, throw immediately (they won't be fixed by retry)
        throw err;
      }
    }
  }
  throw new Error(`Transaction failed after ${maxRetries} attempts: ${lastError.message}`);
}

let solPrice = 150;
async function updateSolPrice() {
  try {
    const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd');
    const data = await res.json();
    if (data.solana?.usd) solPrice = data.solana.usd;
  } catch (e) { console.warn('SOL price fetch failed:', e.message); }
}
updateSolPrice();
setInterval(updateSolPrice, 60000);

app.get('/api/health', async (req, res) => {
  const rpcOk = await testRPCConnection();
  res.json({ 
    ok: true, 
    ipfs: pinataConfigured(), 
    rpc: RPC_URL, 
    rpcConnected: rpcOk,
    solPrice 
  });
});

app.get('/api/test-rpc', async (req, res) => {
  try {
    const version = await connection.getVersion();
    const slot = await connection.getSlot();
    const blockHeight = await connection.getBlockHeight();
    
    res.json({
      success: true,
      rpc: RPC_URL,
      version: version['solana-core'],
      slot,
      blockHeight,
      message: 'RPC connection is working'
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message,
      rpc: RPC_URL,
      suggestion: 'Try a different RPC endpoint in your .env file. Free options: https://solana.public-rpc.com or get a free key from helius.dev'
    });
  }
});

app.get('/api/wallet-balance/:address', async (req, res) => {
  try {
    const lamports = await connection.getBalance(new PublicKey(req.params.address));
    res.json({ address: req.params.address, balanceSol: lamports / LAMPORTS_PER_SOL });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/sol-price', (req, res) => { res.json({ solPrice }); });

// ---- Cost Calculator ----
app.post('/api/calculate-cost', async (req, res) => {
  try {
    const { supply, initialPrice, addPool, liquiditySol, decimals } = req.body;
    const decNum = parseInt(decimals) || 9;

    const rentEx = await getMinimumBalanceForRentExemptMint(connection);
    const rentSol = Number(rentEx) / LAMPORTS_PER_SOL;

    const mintFee = 0.002; const ataFee = 0.002;
    const mintToFee = 0.000005;
    const metadataFee = 0.006;
    let poolFee = 0;
    if (addPool) poolFee = 0.035;

    const platPct = 0.01;
    const base = rentSol + mintFee + ataFee + mintToFee + metadataFee + poolFee;
    const plat = base * platPct;
    const txFees = 0.000015 * (6 + (addPool ? 5 : 0));
    const total = base + plat + txFees;

    const supplyHuman = Number(supply);
    const priceSol = initialPrice / solPrice;

    let pd = null;
    if (addPool) {
      const liq = parseFloat(liquiditySol) || 0.1;
      const tokenAmt = liq / priceSol;
      pd = {
        liquiditySol: liq,
        liquidityUsd: parseFloat((liq * solPrice).toFixed(2)),
        tokensForPool: parseFloat(tokenAmt.toFixed(6)),
        poolRatio: `1 SOL = ${(1 / priceSol).toFixed(4)} tokens`,
        initialPricePerToken: `$${initialPrice}`,
        poolFees: { sol: parseFloat(poolFee.toFixed(6)), usd: parseFloat((poolFee * solPrice).toFixed(2)) }
      };
    }

    res.json({
      solPrice,
      costs: {
        rentExemption: { sol: parseFloat(rentSol.toFixed(6)), usd: parseFloat((rentSol * solPrice).toFixed(2)) },
        mintAccount: { sol: mintFee, usd: parseFloat((mintFee * solPrice).toFixed(2)) },
        ataCreation: { sol: ataFee, usd: parseFloat((ataFee * solPrice).toFixed(2)) },
        mintToFee: { sol: mintToFee, usd: parseFloat((mintToFee * solPrice).toFixed(2)) },
        metadataCreation: { sol: metadataFee, usd: parseFloat((metadataFee * solPrice).toFixed(2)) },
        poolCreation: pd ? pd.poolFees : { sol: 0, usd: 0 },
        platformFee: { sol: parseFloat(plat.toFixed(6)), usd: parseFloat((plat * solPrice).toFixed(2)) },
        txFees: { sol: parseFloat(txFees.toFixed(6)), usd: parseFloat((txFees * solPrice).toFixed(2)) }
      },
      totalCostSol: parseFloat(total.toFixed(6)),
      totalCostUsd: parseFloat((total * solPrice).toFixed(2)),
      tokenDetails: { targetPriceUsd: initialPrice, priceInSol: parseFloat(priceSol.toFixed(8)), supply: supplyHuman, decimals: decNum, marketCapUsd: parseFloat((supplyHuman * initialPrice).toFixed(2)) },
      poolDetails: pd
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// ---- Validation ----
app.post('/api/validate', async (req, res) => {
  const warnings = [];
  try {
    const { secretKey, name, symbol, decimals, supply, uri, addPool, liquiditySol, targetPrice } = req.body;

    if (!secretKey) return res.json({ valid: false, errors: ['Wallet private key is required'], warnings: [] });
    let keyBytes;
    try { keyBytes = bs58.decode(secretKey); } catch { return res.json({ valid: false, errors: ['Invalid private key format'], warnings: [] }); }
    if (keyBytes.length !== 64) return res.json({ valid: false, errors: ['Invalid key length. Must be 64 bytes.'], warnings: [] });

    const payer = Keypair.fromSecretKey(keyBytes);

    if (!name || !name.trim()) return res.json({ valid: false, errors: ['Token name is required'], warnings });
    if (name.length > 32) warnings.push(`Name > 32 chars, will be truncated.`);
    if (!symbol || !symbol.trim()) return res.json({ valid: false, errors: ['Symbol is required'], warnings });
    if (symbol.length > 10) warnings.push(`Symbol > 10 chars, truncated.`);

    const supNum = parseInt(supply);
    if (!supNum || supNum <= 0) return res.json({ valid: false, errors: ['Supply must be positive'], warnings });

    const decNum = parseInt(decimals) || 9;
    if (decNum < 0 || decNum > 9) return res.json({ valid: false, errors: ['Decimals 0-9'], warnings });

    if (uri && uri.startsWith('data:')) {
      return res.json({ valid: false, errors: ['Data URI metadata is too long for on-chain storage. Upload logo to IPFS first.'], warnings });
    }
    if (uri && uri.length > 200) {
      warnings.push(`Metadata URI is ${uri.length} chars. On-chain limit ~200. Use IPFS (Pinata) for shorter URLs.`);
    }
    if (!uri || !uri.trim()) {
      return res.json({ valid: false, errors: ['Metadata URI required. Upload logo to create IPFS metadata (name, symbol, image).'], warnings });
    }
    if (!pinataConfigured() && uri && !uri.startsWith('http')) {
      warnings.push('Set PINATA_JWT in .env to auto-upload metadata to IPFS.');
    }

    if (!targetPrice || parseFloat(targetPrice) <= 0) {
      return res.json({ valid: false, errors: ['Target price (USD) is required'], warnings });
    }

    const poolAdd = addPool === true || addPool === 'true';
    const liqVal = parseFloat(liquiditySol) || 0;

    if (poolAdd && liqVal < 0.001) {
      warnings.push('Very low liquidity. Pool ratio may be unstable at this price.');
    }

    if (poolAdd) {
      const pSol = parseFloat(targetPrice) / solPrice;
      const tokAmt = Math.ceil(liqVal / pSol);
      if (tokAmt <= 0) {
        return res.json({ valid: false, errors: [`Pool needs at least 1 token but at \$${targetPrice} with ${liqVal} SOL you get 0 tokens. Increase SOL liquidity to at least $${(pSol).toFixed(4)} SOL.`], warnings });
      }
      if (tokAmt < 2) {
        warnings.push(`Very small pool: ${tokAmt} tokens with ${liqVal} SOL. Price may be extremely volatile.`);
      }
    }

    let balance;
    try { balance = await connection.getBalance(payer.publicKey); } catch { warnings.push('Could not check balance. Ensure enough SOL for fees + liquidity.'); }

    const estimatedFees = poolAdd ? 0.048 : 0.018;
    const totalNeeded = estimatedFees + (poolAdd ? liqVal : 0);

    if (balance !== undefined && balance < totalNeeded * LAMPORTS_PER_SOL) {
      const balSol = balance / LAMPORTS_PER_SOL;
      return res.json({
        valid: false,
        errors: [`Insufficient balance: ${balSol.toFixed(6)} SOL. Need at least ${totalNeeded.toFixed(4)} SOL (fees${poolAdd ? ' + liquidity' : ''}).`],
        warnings
      });
    }

    res.json({ valid: true, errors: [], warnings, wallet: { address: payer.publicKey.toBase58(), balanceSol: balance !== undefined ? (balance / LAMPORTS_PER_SOL).toFixed(6) : 'unknown', sufficient: balance !== undefined ? balance >= totalNeeded * LAMPORTS_PER_SOL : true, neededSol: totalNeeded.toFixed(4) } });
  } catch (err) { res.json({ valid: false, errors: ['Validation error: ' + err.message], warnings }); }
});

// ---- Create Token + Optional Pool ----
app.post('/api/create-token', async (req, res) => {
  try {
    const { secretKey, name, symbol, decimals, supply, uri, addPool, liquiditySol, targetPrice, revokeMintAuthority } = req.body;
    if (!secretKey) return res.status(400).json({ error: 'Wallet private key required' });

    const keyBytes = bs58.decode(secretKey);
    if (keyBytes.length !== 64) return res.status(400).json({ error: 'Invalid private key' });
    const payer = Keypair.fromSecretKey(keyBytes);

    const walletBalance = await connection.getBalance(payer.publicKey);
    console.log(`Wallet: ${payer.publicKey.toBase58()} | Balance: ${walletBalance / LAMPORTS_PER_SOL} SOL`);

    const mintKeypair = Keypair.generate();
    const decimalsNum = decimals || 9;
    const supplyRaw = BigInt(supply);
    const supplyAmount = supplyRaw * BigInt(10) ** BigInt(decimalsNum);

    const startTime = Date.now();
    const transactions = [];
    let metadataSig = null;
    let poolSig = null;
    let poolAddress = null;

    // Step 1-4: Create mint, init, ATA, mint tokens
    const lamports = await getMinimumBalanceForRentExemptMint(connection);
    const tx1 = await sendTransactionWithRetry(new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 200000 }),
      ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 5000 }),
      SystemProgram.createAccount({ fromPubkey: payer.publicKey, newAccountPubkey: mintKeypair.publicKey, space: MINT_SIZE, lamports, programId: TOKEN_PROGRAM_ID })
    ), [payer, mintKeypair]);
    transactions.push({ step: 'create-mint', sig: tx1 });
    console.log('1/5 Mint:', tx1);

    const tx2 = await sendTransactionWithRetry(new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 100000 }),
      createInitializeMintInstruction(mintKeypair.publicKey, decimalsNum, payer.publicKey, payer.publicKey, TOKEN_PROGRAM_ID)
    ), [payer]);
    transactions.push({ step: 'init-mint', sig: tx2 });
    console.log('2/5 Init:', tx2);

    const ata = await getAssociatedTokenAddress(mintKeypair.publicKey, payer.publicKey);
    const tx3 = await sendTransactionWithRetry(new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 100000 }),
      createAssociatedTokenAccountInstruction(payer.publicKey, ata, payer.publicKey, mintKeypair.publicKey)
    ), [payer]);
    transactions.push({ step: 'create-ata', sig: tx3 });
    console.log('3/5 ATA:', tx3);

    const tx4 = await sendTransactionWithRetry(new Transaction().add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: 100000 }),
      createMintToInstruction(mintKeypair.publicKey, ata, payer.publicKey, supplyAmount, [], TOKEN_PROGRAM_ID)
    ), [payer]);
    transactions.push({ step: 'mint-tokens', sig: tx4 });
    console.log('4/5 Mint:', tx4);

    // Step 5: Metadata - CRITICAL for name, symbol, and logo
    console.log('Creating metadata with:');
    console.log('  Name:', name);
    console.log('  Symbol:', symbol);
    console.log('  URI:', uri);
    console.log('  Mint:', mintKeypair.publicKey.toBase58());
    
    if (!uri || uri.trim() === '') {
      console.error('❌ Metadata URI is empty! Token will have no name or logo.');
      return res.status(400).json({
        error: 'Metadata URI is required. Upload logo to IPFS first.',
        mintAddress: mintKeypair.publicKey.toBase58(),
        note: 'Token was created but has no metadata (no name/symbol/logo)'
      });
    }
    
    // Step 5: Metadata - Using Umi with createFungible (TESTED METHOD)
    console.log('Creating metadata with:');
    console.log('  Name:', name);
    console.log('  Symbol:', symbol);
    console.log('  URI:', uri);
    console.log('  Mint:', mintKeypair.publicKey.toBase58());
    
    if (!uri || uri.trim() === '') {
      console.error('❌ Metadata URI is empty! Token will have no name or logo.');
      return res.status(400).json({
        error: 'Metadata URI is required. Upload logo to IPFS first.',
        mintAddress: mintKeypair.publicKey.toBase58(),
        note: 'Token was created but has no metadata (no name/symbol/logo)'
      });
    }
    
    try {
      // Use mpl-token-metadata's createFungible - simplest & most reliable
      const { createFungible } = require('@metaplex-foundation/mpl-token-metadata');
      const { generateSigner, percentAmount: umiPercentAmount } = require('@metaplex-foundation/umi');
      
      const umi = createUmi(RPC_URL);
      const umiKeypair = umi.eddsa.createKeypairFromSecretKey(keyBytes);
      const umiSigner = createSignerFromKeypair(umi, umiKeypair);
      umi.use(signerIdentity(umiSigner));
      
      // Convert existing mint to Umi format
      const mintUmiKeypair = umi.eddsa.createKeypairFromSecretKey(mintKeypair.secretKey);
      const mintSigner = createSignerFromKeypair(umi, mintUmiKeypair);
      
      console.log('Creating metadata account using createFungible...');
      
      const result = await createFungible(umi, {
        mint: mintSigner,
        name: (name || 'Token').substring(0, 32).trim(),
        symbol: (symbol || 'TKN').substring(0, 10).trim(),
        uri: uri.trim().substring(0, 200),
        sellerFeeBasisPoints: umiPercentAmount(0),
        decimals: decimalsNum || 9
      }).sendAndConfirm(umi, {
        send: { skipPreflight: false },
        confirm: { commitment: 'confirmed' }
      });
      
      metadataSig = bs58.encode(result.signature);
      transactions.push({ step: 'metadata', sig: metadataSig });
      console.log('✅ 5/5 Metadata created:', metadataSig);
      
    } catch (metaErr) {
      console.error('❌ Metadata creation failed:', metaErr?.message || metaErr);
      console.error('Error type:', typeof metaErr);
      
      if (metaErr?.stack) {
        console.error('Stack:', metaErr.stack.substring(0, 500));
      }
      if (metaErr?.logs) {
        console.error('Transaction logs:', metaErr.logs);
      }
      
      const errorMsg = metaErr?.message || metaErr?.toString() || 'Unknown metadata error';
      transactions.push({ step: 'metadata-failed', error: errorMsg });
      
      // Return error - token exists but has no metadata
      return res.status(500).json({
        error: 'Token created but metadata failed: ' + errorMsg,
        mintAddress: mintKeypair.publicKey.toBase58(),
        tokenAccount: ata.toBase58(),
        transactions,
        note: 'Token exists in your wallet but has no name/symbol/logo. Try testing on devnet first: npm run switch:devnet'
      });
    }

    // Step 5b: Revoke mint authority (recommended for $1 stable-style tokens)
    const shouldRevoke = revokeMintAuthority !== false && revokeMintAuthority !== 'false';
    if (shouldRevoke) {
      try {
        const revokeTx = await sendTransactionWithRetry(new Transaction().add(
          ComputeBudgetProgram.setComputeUnitLimit({ units: 50000 }),
          createSetAuthorityInstruction(mintKeypair.publicKey, payer.publicKey, AuthorityType.MintTokens, null, [], TOKEN_PROGRAM_ID)
        ), [payer]);
        transactions.push({ step: 'revoke-mint-authority', sig: revokeTx });
        console.log('Mint authority revoked:', revokeTx);
      } catch (revokeErr) {
        console.error('Revoke mint authority failed:', revokeErr.message);
        transactions.push({ step: 'revoke-mint-failed', error: revokeErr.message });
      }
    }

    // Step 6: Optional Raydium Pool - REQUIRES OpenBook Market First
    if (addPool === true || addPool === 'true') {
      try {
        console.log('⚠️  Pool creation requires an OpenBook market to exist first.');
        console.log('⚠️  Raydium V4 pools need a market ID, which must be created separately.');
        console.log('⚠️  Alternative: Use Raydium CPMM (Concentrated Liquidity) or Jupiter swap pools instead.');
        
        // For now, we skip automatic pool creation and explain the limitation
        transactions.push({ 
          step: 'pool-skipped', 
          warning: 'Raydium V4 pool requires OpenBook market creation first. This is not yet automated. Use pump.fun, Raydium UI, or Jupiter to add liquidity manually after token creation.' 
        });
        
        console.log('Token created successfully. To add liquidity:');
        console.log('1. Go to https://raydium.io/liquidity/create/');
        console.log('2. Or use https://jup.ag/ to create a Jupiter pool');
        console.log('3. Or use pump.fun for instant liquidity');
        
      } catch (poolErr) {
        console.error('Pool creation error:', poolErr.message);
        transactions.push({ step: 'pool-failed', error: poolErr.message });
      }
    }

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);

    res.json({
      success: true,
      mintAddress: mintKeypair.publicKey.toBase58(),
      tokenAccount: ata.toBase58(),
      metadataSig,
      poolSig,
      poolAddress,
      supply: supplyAmount.toString(),
      transactions,
      duration: `${duration}s`,
      tokenInfo: { name, symbol, decimals: decimalsNum, supply: supplyAmount.toString(), targetPrice, liquiditySol }
    });
  } catch (err) {
    console.error('Token creation error:', err);
    res.status(500).json({ error: err.message, logs: err.logs });
  }
});

app.get('/api/ipfs-status', (req, res) => {
  res.json({ configured: pinataConfigured(), gateway: process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs' });
});

app.post('/api/upload-metadata', upload.single('image'), async (req, res) => {
  try {
    const { name, symbol, description, imageUrl, website, twitter, telegram, discord } = req.body;
    if (!pinataConfigured()) {
      return res.status(400).json({
        error: 'IPFS not configured. Set PINATA_JWT in .env (get free key at pinata.cloud), or paste an existing metadata IPFS URL.'
      });
    }
    const result = await uploadTokenMetadata({
      name,
      symbol,
      description,
      imageBuffer: req.file?.buffer,
      imageFilename: req.file?.originalname,
      imageUrl: imageUrl || undefined,
      website,
      twitter,
      telegram,
      discord
    });
    res.json({ success: true, metadataUri: result.metadataUri, imageUrl: result.imageUrl, metadata: result.metadata });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/upload-image', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No image file' });
    if (!pinataConfigured()) {
      return res.status(400).json({ error: 'Set PINATA_JWT in .env for IPFS upload. Data URIs do not work in wallets.' });
    }
    const { pinFileToIpfs } = require('./ipfs');
    const imageUrl = await pinFileToIpfs(req.file.buffer, req.file.originalname || 'logo.png');
    res.json({ success: true, uri: imageUrl, imageUrl });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => { console.log(`CoinMaker API running on port ${PORT}`); });
