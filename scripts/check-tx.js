// Check transaction details from Solscan
const fetch = require('node-fetch');

async function checkTransaction(txSignature) {
  console.log('\n🔍 Checking Transaction on Solana...\n');
  console.log('Signature:', txSignature);
  console.log('View on Solscan: https://solscan.io/tx/' + txSignature);
  
  try {
    // Try to get transaction from mainnet RPC
    const response = await fetch('https://api.mainnet-beta.solana.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getTransaction',
        params: [
          txSignature,
          {
            encoding: 'jsonParsed',
            maxSupportedTransactionVersion: 0
          }
        ]
      })
    });
    
    const data = await response.json();
    
    if (data.error) {
      console.log('❌ Error:', data.error.message);
      return;
    }
    
    if (!data.result) {
      console.log('❌ Transaction not found on mainnet');
      console.log('💡 Try checking on devnet or testnet if this was a test token');
      return;
    }
    
    const tx = data.result;
    console.log('\n✅ Transaction Found:');
    console.log('  Block Time:', new Date(tx.blockTime * 1000).toLocaleString());
    console.log('  Slot:', tx.slot);
    console.log('  Success:', tx.meta.err === null ? '✅ Yes' : '❌ Failed');
    console.log('  Fee:', tx.meta.fee / 1e9, 'SOL');
    
    // Look for token creation instructions
    const instructions = tx.transaction.message.instructions;
    console.log('\n📋 Instructions:', instructions.length);
    
    let mintAddress = null;
    let metadataUri = null;
    
    for (let i = 0; i < instructions.length; i++) {
      const ix = instructions[i];
      console.log(`\n  [${i + 1}] Program:`, ix.programId || ix.program);
      
      if (ix.parsed) {
        console.log('      Type:', ix.parsed.type);
        if (ix.parsed.type === 'initializeMint' || ix.parsed.type === 'initializeMint2') {
          mintAddress = ix.parsed.info.mint;
          console.log('      🪙 Mint Address:', mintAddress);
        }
      } else if (ix.data) {
        console.log('      Data (base64):', ix.data.substring(0, 50) + '...');
      }
    }
    
    if (mintAddress) {
      console.log('\n🎯 Token Mint Address:', mintAddress);
      console.log('   View on Solscan: https://solscan.io/token/' + mintAddress);
      
      // Check for metadata
      console.log('\n🔍 Checking for metadata account...');
      const { Metadata } = require('@metaplex-foundation/mpl-token-metadata');
      const { PublicKey, Connection } = require('@solana/web3.js');
      
      const connection = new Connection('https://api.mainnet-beta.solana.com', 'confirmed');
      const mintPubkey = new PublicKey(mintAddress);
      
      try {
        const metadataPDA = await Metadata.getPDA(mintPubkey);
        const metadataAccount = await connection.getAccountInfo(metadataPDA);
        
        if (metadataAccount) {
          const metadata = Metadata.deserialize(metadataAccount.data)[0];
          console.log('\n✅ Metadata Found:');
          console.log('   Name:', metadata.data.name.replace(/\0/g, '').trim());
          console.log('   Symbol:', metadata.data.symbol.replace(/\0/g, '').trim());
          console.log('   URI:', metadata.data.uri.replace(/\0/g, '').trim());
          
          metadataUri = metadata.data.uri.replace(/\0/g, '').trim();
          
          if (metadataUri && metadataUri.startsWith('http')) {
            console.log('\n📥 Fetching logo from IPFS...');
            try {
              const jsonResponse = await fetch(metadataUri);
              const json = await jsonResponse.json();
              console.log('\n✅ Logo & Details:');
              console.log('   Name:', json.name);
              console.log('   Symbol:', json.symbol);
              console.log('   Image:', json.image);
              console.log('   Description:', json.description || 'None');
              
              console.log('\n✅ Everything is set correctly!');
              console.log('💡 If wallet doesn\'t show logo yet:');
              console.log('   - Wallets cache metadata (24-48 hours)');
              console.log('   - Try refreshing or reimporting token');
              console.log('   - Check on Solscan to verify');
            } catch (fetchErr) {
              console.log('⚠️  Could not fetch JSON:', fetchErr.message);
            }
          }
        } else {
          console.log('\n❌ No metadata account found!');
          console.log('\n💡 This means:');
          console.log('   - Token was created but metadata step failed');
          console.log('   - Name, symbol, logo are NOT on-chain');
          console.log('   - Wallets will show "Unknown Token"');
          console.log('\n🔧 Possible causes:');
          console.log('   1. Metadata URI was empty or invalid');
          console.log('   2. Transaction failed during metadata creation');
          console.log('   3. IPFS upload didn\'t complete before token launch');
          console.log('\n🔧 To fix for next time:');
          console.log('   1. Ensure PINATA_JWT is in .env');
          console.log('   2. Upload logo first');
          console.log('   3. Click "Upload Metadata to IPFS"');
          console.log('   4. Wait for success message with URI');
          console.log('   5. Then launch token');
        }
      } catch (metaErr) {
        console.log('❌ Error checking metadata:', metaErr.message);
      }
      
    } else {
      console.log('\n⚠️  Could not find mint address in transaction');
    }
    
  } catch (err) {
    console.log('❌ Error:', err.message);
  }
}

const txSig = process.argv[2];
if (!txSig) {
  console.log('Usage: node scripts/check-tx.js <TRANSACTION_SIGNATURE>');
  console.log('Example: node scripts/check-tx.js 5SpewPJP...');
  process.exit(1);
}

checkTransaction(txSig);
