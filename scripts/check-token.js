// Check token metadata on-chain
const { Connection, PublicKey } = require('@solana/web3.js');
const { Metadata } = require('@metaplex-foundation/mpl-token-metadata');

const MAINNET_RPC = 'https://api.mainnet-beta.solana.com';

async function checkToken(mintAddress) {
  console.log('\n🔍 Checking Token Metadata...\n');
  console.log('Mint Address:', mintAddress);
  
  const connection = new Connection(MAINNET_RPC, 'confirmed');
  
  try {
    // Get mint info
    const mintPubkey = new PublicKey(mintAddress);
    const mintInfo = await connection.getParsedAccountInfo(mintPubkey);
    
    if (!mintInfo.value) {
      console.log('❌ Token mint not found on mainnet');
      return;
    }
    
    console.log('\n✅ Token Mint Found:');
    const data = mintInfo.value.data.parsed.info;
    console.log('  Decimals:', data.decimals);
    console.log('  Supply:', data.supply);
    console.log('  Mint Authority:', data.mintAuthority || 'Revoked ✅');
    console.log('  Freeze Authority:', data.freezeAuthority || 'None');
    
    // Check for metadata account
    const metadataPDA = await Metadata.getPDA(mintPubkey);
    console.log('\n📋 Metadata PDA:', metadataPDA.toBase58());
    
    try {
      const metadataAccount = await connection.getAccountInfo(metadataPDA);
      
      if (!metadataAccount) {
        console.log('❌ No metadata account found');
        console.log('\n💡 This means:');
        console.log('   - Token was created without metadata');
        console.log('   - Name, symbol, and logo are NOT set on-chain');
        console.log('   - Wallets will show this as "Unknown Token"');
        console.log('\n🔧 To fix:');
        console.log('   1. Make sure PINATA_JWT is in .env');
        console.log('   2. Upload logo and click "Upload Metadata to IPFS"');
        console.log('   3. Wait for IPFS URI before launching token');
        return;
      }
      
      const metadata = Metadata.deserialize(metadataAccount.data)[0];
      
      console.log('\n✅ Metadata Account Found:');
      console.log('  Name:', metadata.data.name.replace(/\0/g, ''));
      console.log('  Symbol:', metadata.data.symbol.replace(/\0/g, ''));
      console.log('  URI:', metadata.data.uri.replace(/\0/g, ''));
      console.log('  Seller Fee:', metadata.data.sellerFeeBasisPoints);
      console.log('  Update Authority:', metadata.updateAuthority.toBase58());
      console.log('  Is Mutable:', metadata.isMutable);
      
      // Fetch metadata JSON from URI
      const uri = metadata.data.uri.replace(/\0/g, '').trim();
      if (uri) {
        console.log('\n📥 Fetching metadata JSON from:', uri);
        try {
          const response = await fetch(uri);
          const json = await response.json();
          
          console.log('\n✅ Metadata JSON:');
          console.log('  Name:', json.name);
          console.log('  Symbol:', json.symbol);
          console.log('  Description:', json.description || 'None');
          console.log('  Image:', json.image);
          
          if (json.extensions) {
            console.log('\n🔗 Social Links:');
            if (json.extensions.website) console.log('  Website:', json.extensions.website);
            if (json.extensions.twitter) console.log('  Twitter:', json.extensions.twitter);
            if (json.extensions.telegram) console.log('  Telegram:', json.extensions.telegram);
            if (json.extensions.discord) console.log('  Discord:', json.extensions.discord);
          }
          
          console.log('\n✅ Everything looks good!');
          console.log('💡 Note: Wallets may take 24-48 hours to cache and display logo.');
          
        } catch (fetchErr) {
          console.log('⚠️  Could not fetch metadata JSON:', fetchErr.message);
          console.log('💡 Make sure URI is accessible and properly formatted.');
        }
      }
      
    } catch (metaErr) {
      console.log('❌ Error reading metadata:', metaErr.message);
    }
    
  } catch (err) {
    console.log('❌ Error:', err.message);
  }
}

// Get mint address from command line or use example
const mintAddress = process.argv[2];

if (!mintAddress) {
  console.log('Usage: node scripts/check-token.js <MINT_ADDRESS>');
  console.log('Example: node scripts/check-token.js 5SpewPJP...');
  process.exit(1);
}

checkToken(mintAddress);
