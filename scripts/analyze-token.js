// Analyze a token to see how it was created
const { Connection, PublicKey, LAMPORTS_PER_SOL } = require('@solana/web3.js');

const MAINNET_RPC = 'https://solana.public-rpc.com';

async function analyzeToken(mintAddress) {
  console.log('\n🔍 Analyzing Token on Solana...\n');
  console.log('Mint Address:', mintAddress);
  console.log('Solscan:', `https://solscan.io/token/${mintAddress}`);
  
  const connection = new Connection(MAINNET_RPC, 'confirmed');
  
  try {
    // Get mint info
    const mintPubkey = new PublicKey(mintAddress);
    const mintInfo = await connection.getParsedAccountInfo(mintPubkey);
    
    if (!mintInfo.value) {
      console.log('❌ Token not found on mainnet');
      return;
    }
    
    const data = mintInfo.value.data.parsed.info;
    console.log('\n📊 Token Info:');
    console.log('  Decimals:', data.decimals);
    console.log('  Supply:', (Number(data.supply) / Math.pow(10, data.decimals)).toLocaleString());
    console.log('  Mint Authority:', data.mintAuthority || '❌ Revoked (Fixed supply)');
    console.log('  Freeze Authority:', data.freezeAuthority || 'None');
    
    // Check metadata
    const { Metadata } = require('@metaplex-foundation/mpl-token-metadata');
    const metadataPDA = await Metadata.getPDA(mintPubkey);
    
    try {
      const metadataAccount = await connection.getAccountInfo(metadataPDA);
      
      if (metadataAccount) {
        const metadata = Metadata.deserialize(metadataAccount.data)[0];
        console.log('\n📝 Metadata:');
        console.log('  Name:', metadata.data.name.replace(/\0/g, '').trim());
        console.log('  Symbol:', metadata.data.symbol.replace(/\0/g, '').trim());
        console.log('  URI:', metadata.data.uri.replace(/\0/g, '').trim());
        
        // Fetch JSON
        const uri = metadata.data.uri.replace(/\0/g, '').trim();
        if (uri.startsWith('http')) {
          try {
            const fetch = require('node-fetch');
            const response = await fetch(uri);
            const json = await response.json();
            console.log('  Image:', json.image);
            if (json.description) console.log('  Description:', json.description.substring(0, 100));
          } catch {}
        }
      } else {
        console.log('\n❌ No metadata found (token has no name/symbol/logo)');
      }
    } catch {}
    
    // Get signature history to find creation
    console.log('\n🔎 Analyzing creation transactions...');
    const signatures = await connection.getSignaturesForAddress(mintPubkey, { limit: 50 });
    
    if (signatures.length > 0) {
      console.log(`\n📜 Found ${signatures.length} transactions`);
      
      // Get oldest (creation) transaction
      const creationSig = signatures[signatures.length - 1];
      console.log('\n🎯 Creation Transaction:');
      console.log('  Signature:', creationSig.signature);
      console.log('  Time:', new Date(creationSig.blockTime * 1000).toLocaleString());
      console.log('  Solscan:', `https://solscan.io/tx/${creationSig.signature}`);
      
      // Get transaction details
      const tx = await connection.getParsedTransaction(creationSig.signature, {
        maxSupportedTransactionVersion: 0
      });
      
      if (tx) {
        console.log('\n💰 Transaction Cost:');
        console.log('  Fee:', (tx.meta.fee / LAMPORTS_PER_SOL).toFixed(6), 'SOL');
        
        // Look for pool creation
        let hasPool = false;
        const instructions = tx.transaction.message.instructions;
        
        for (const ix of instructions) {
          const programId = ix.programId?.toBase58() || ix.program;
          
          // Raydium AMM V4
          if (programId === '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8') {
            hasPool = true;
            console.log('\n🏊 Pool Found:');
            console.log('  Type: Raydium AMM V4');
            console.log('  Program:', programId);
          }
          
          // Raydium CPMM
          if (programId === 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C') {
            hasPool = true;
            console.log('\n🏊 Pool Found:');
            console.log('  Type: Raydium CPMM (Concentrated)');
            console.log('  Program:', programId);
          }
          
          // Orca
          if (programId === 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc') {
            hasPool = true;
            console.log('\n🏊 Pool Found:');
            console.log('  Type: Orca Whirlpool');
            console.log('  Program:', programId);
          }
          
          // Meteora
          if (programId === 'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo') {
            hasPool = true;
            console.log('\n🏊 Pool Found:');
            console.log('  Type: Meteora DLMM');
            console.log('  Program:', programId);
          }
        }
        
        if (!hasPool) {
          console.log('\n❌ No pool found in creation transaction');
          console.log('   Pool might have been created separately');
        }
        
        // Estimate total cost
        console.log('\n💵 Estimated Creation Cost:');
        console.log('  Base Fee:', (tx.meta.fee / LAMPORTS_PER_SOL).toFixed(6), 'SOL');
        console.log('  + Rent (~0.002 SOL)');
        console.log('  + Metadata (~0.006 SOL)');
        if (hasPool) {
          console.log('  + Pool creation (0.5-2 SOL typically)');
          console.log('  + Liquidity deposit (varies)');
        }
        console.log('\n  Minimum: ~0.01-0.05 SOL (token only)');
        if (hasPool) {
          console.log('  With pool: 0.5-5 SOL+ (depends on liquidity)');
        }
      }
    }
    
  } catch (err) {
    console.log('❌ Error:', err.message);
  }
}

const mintAddress = process.argv[2] || '8oW2k18o8a7H1Lvat8b7YHkFYjeRcqm7CqwfKaEqyLBe';
analyzeToken(mintAddress);
