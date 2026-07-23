// Test IPFS upload configuration
const fs = require('fs');
const path = require('path');

// Load .env
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach((line) => {
    const m = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
}

const { pinataConfigured, uploadTokenMetadata } = require('../server/ipfs');

async function testIPFS() {
  console.log('\n🧪 Testing IPFS Configuration...\n');
  
  // Check if PINATA_JWT is set
  if (!pinataConfigured()) {
    console.error('❌ PINATA_JWT is not configured in .env file');
    console.log('\n📝 To fix this:');
    console.log('1. Go to https://pinata.cloud and create a free account');
    console.log('2. Navigate to API Keys section');
    console.log('3. Create a new JWT token');
    console.log('4. Add it to your .env file as:');
    console.log('   PINATA_JWT=your_jwt_token_here\n');
    process.exit(1);
  }
  
  console.log('✅ PINATA_JWT is configured\n');
  
  // Test with sample logo from project
  const logoPath = path.join(__dirname, '..', '825.png');
  if (!fs.existsSync(logoPath)) {
    console.log('⚠️  825.png not found, testing with imageUrl only\n');
  }
  
  try {
    console.log('📤 Uploading test metadata to IPFS...\n');
    
    const testData = {
      name: 'Test Token',
      symbol: 'TEST',
      description: 'This is a test token for IPFS upload',
      imageUrl: 'https://gateway.pinata.cloud/ipfs/QmTest123', // placeholder
      website: 'https://example.com',
      twitter: 'https://twitter.com/example'
    };
    
    // If logo exists, use it
    let imageBuffer;
    if (fs.existsSync(logoPath)) {
      imageBuffer = fs.readFileSync(logoPath);
      testData.imageBuffer = imageBuffer;
      testData.imageFilename = '825.png';
      delete testData.imageUrl; // Use actual file instead
      console.log('📁 Using local logo: 825.png');
    }
    
    const result = await uploadTokenMetadata(testData);
    
    console.log('\n✅ IPFS Upload Successful!\n');
    console.log('📍 Metadata URI:', result.metadataUri);
    console.log('🖼️  Image URL:', result.imageUrl);
    console.log('\n📋 Metadata JSON:');
    console.log(JSON.stringify(result.metadata, null, 2));
    console.log('\n✨ Your IPFS configuration is working correctly!');
    console.log('You can now use "Upload Metadata to IPFS" button in the UI.\n');
    
  } catch (error) {
    console.error('\n❌ IPFS Upload Failed:', error.message);
    console.log('\n🔍 Troubleshooting:');
    console.log('1. Check that your PINATA_JWT is valid (not expired)');
    console.log('2. Verify your internet connection');
    console.log('3. Check Pinata dashboard: https://app.pinata.cloud');
    console.log('4. Make sure you have sufficient Pinata storage quota\n');
    process.exit(1);
  }
}

testIPFS();
