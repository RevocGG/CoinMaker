const FormData = require('form-data');
const fetch = require('node-fetch');

const PINATA_JWT = process.env.PINATA_JWT;
const GATEWAY = process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs';

function pinataConfigured() {
  return Boolean(PINATA_JWT);
}

async function pinFileToIpfs(buffer, filename) {
  if (!PINATA_JWT) throw new Error('PINATA_JWT is not set. Add it to .env for IPFS uploads.');
  const form = new FormData();
  form.append('file', buffer, { filename });
  const res = await fetch('https://api.pinata.cloud/pinning/pinFileToIPFS', {
    method: 'POST',
    headers: { Authorization: `Bearer ${PINATA_JWT}` },
    body: form
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.message || 'Pinata file upload failed');
  return `${GATEWAY}/${data.IpfsHash}`;
}

async function pinJsonToIpfs(json) {
  if (!PINATA_JWT) throw new Error('PINATA_JWT is not set. Add it to .env for IPFS uploads.');
  const res = await fetch('https://api.pinata.cloud/pinning/pinJSONToIPFS', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PINATA_JWT}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      pinataContent: json,
      pinataMetadata: { name: `${json.symbol || 'token'}-metadata.json` }
    })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || data.message || 'Pinata JSON upload failed');
  return `${GATEWAY}/${data.IpfsHash}`;
}

function buildTokenMetadata({ name, symbol, description, imageUrl, website, twitter, telegram, discord }) {
  const meta = {
    name: name || 'Token',
    symbol: symbol || 'TKN',
    description: description || '',
    image: imageUrl,
    properties: {
      files: [{ uri: imageUrl, type: 'image/png' }],
      category: 'image'
    }
  };
  const links = {};
  if (website) links.website = website;
  if (twitter) links.twitter = twitter;
  if (telegram) links.telegram = telegram;
  if (discord) links.discord = discord;
  if (Object.keys(links).length) meta.extensions = links;
  return meta;
}

async function uploadTokenMetadata({ name, symbol, description, imageBuffer, imageFilename, imageUrl, website, twitter, telegram, discord }) {
  let finalImageUrl = imageUrl;
  if (imageBuffer) {
    finalImageUrl = await pinFileToIpfs(imageBuffer, imageFilename || 'logo.png');
  }
  if (!finalImageUrl) throw new Error('Logo image or URL is required for metadata');
  const json = buildTokenMetadata({ name, symbol, description, imageUrl: finalImageUrl, website, twitter, telegram, discord });
  const metadataUri = await pinJsonToIpfs(json);
  return { metadataUri, imageUrl: finalImageUrl, metadata: json };
}

module.exports = { pinataConfigured, uploadTokenMetadata, buildTokenMetadata, pinJsonToIpfs, pinFileToIpfs };
