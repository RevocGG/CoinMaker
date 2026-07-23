import React, { useRef } from 'react'

export default function TokenForm({ formData, updateField, onCalculate, loading, uploading, onLogoUpload, onUploadMetadata, ipfsReady, solPrice }) {
  const fileRef = useRef(null)
  const supplyHuman = Number(formData.supply) || 0
  const dec = formData.decimals ?? 9

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (file) onLogoUpload(file)
  }

  const handleUrlChange = (e) => {
    const url = e.target.value
    updateField('logoUrl', url)
    if (url && url.match(/^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg)(\?.*)?$/i)) {
      updateField('logoPreview', url)
    }
  }

  return (
    <div className="card">
      <h2>Token Details</h2>
      <p className="hint" style={{ marginBottom: 12 }}>
        $1 stable-style token: 6 decimals, Raydium pool, IPFS metadata (like Solscan tokens with wallet logo & Jupiter price).
      </p>

      {ipfsReady === false && (
        <p className="warning" style={{ marginBottom: 12 }}>
          IPFS not configured — set <code>PINATA_JWT</code> in <code>.env</code> (free at pinata.cloud) so logo & name show in Phantom/Jupiter.
        </p>
      )}
      {formData.metadataUri && (
        <p className="hint" style={{ color: '#14F195', marginBottom: 12 }}>
          ✓ Metadata on IPFS ready
        </p>
      )}

      <div className="form-group">
        <label>Logo {uploading ? '(uploading...)' : ''}</label>
        <div className="logo-upload">
          <div
            className="logo-preview"
            onClick={() => fileRef.current?.click()}
          >
            {formData.logoPreview ? (
              <img src={formData.logoPreview} alt="Logo preview" />
            ) : (
              <div className="logo-placeholder">
                <span>+</span>
                <small>Click or paste URL</small>
              </div>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group form-half">
          <label>Logo URL (or upload above)</label>
          <input
            type="text"
            placeholder="https://example.com/logo.png"
            value={formData.logoUrl}
            onChange={handleUrlChange}
          />
        </div>
        <div className="form-group form-half">
          <label>Or Upload File</label>
          <button
            type="button"
            className="btn btn-outline"
            style={{ width: '100%', marginTop: 4 }}
            onClick={() => fileRef.current?.click()}
          >
            Choose File
          </button>
        </div>
      </div>

      <div className="form-group">
        <label>Token Name *</label>
        <input
          type="text"
          placeholder="e.g. My Dollar Coin"
          value={formData.name}
          onChange={e => updateField('name', e.target.value)}
        />
      </div>

      <div className="form-group">
        <label>Symbol *</label>
        <input
          type="text"
          placeholder="e.g. MDC"
          maxLength={10}
          value={formData.symbol}
          onChange={e => updateField('symbol', e.target.value.toUpperCase())}
        />
      </div>

      <div className="form-row">
        <div className="form-group form-half">
          <label>Decimals</label>
          <select value={formData.decimals} onChange={e => updateField('decimals', parseInt(e.target.value))}>
            <option value={0}>0</option>
            <option value={6}>6 (USDT-style)</option>
            <option value={9}>9</option>
          </select>
        </div>
        <div className="form-group form-half">
          <label>Target Price (USD) *</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="1"
            value={formData.targetPrice}
            onChange={e => updateField('targetPrice', e.target.value)}
          />
        </div>
      </div>

      <div className="form-group">
        <label>Total Supply *</label>
        <input
          type="number"
          placeholder="50000000000"
          value={formData.supply}
          onChange={e => updateField('supply', e.target.value)}
        />
        <small>
          {supplyHuman
            ? `${supplyHuman.toLocaleString()} tokens (${dec} decimals on-chain)`
            : 'Human-readable token count'}
        </small>
      </div>

      <div className="form-group">
        <label>Description</label>
        <textarea
          rows={2}
          placeholder="Brief description of your token..."
          value={formData.description}
          onChange={e => updateField('description', e.target.value)}
        />
      </div>

      <button
        type="button"
        className="btn btn-outline"
        style={{ width: '100%', marginBottom: 12 }}
        onClick={onUploadMetadata}
        disabled={uploading || !formData.name || !formData.symbol}
      >
        {uploading ? 'Uploading to IPFS...' : 'Upload Metadata to IPFS'}
      </button>

      <div className="form-group">
        <label>Metadata URI (optional — auto-filled after upload)</label>
        <input
          type="text"
          placeholder="https://gateway.pinata.cloud/ipfs/..."
          value={formData.metadataUri}
          onChange={e => updateField('metadataUri', e.target.value)}
        />
      </div>

      <div className="card-divider"></div>
      <h3>Social Links</h3>

      <div className="form-group">
        <label>Website</label>
        <input
          type="text"
          placeholder="https://mycoin.com"
          value={formData.website}
          onChange={e => updateField('website', e.target.value)}
        />
      </div>

      <div className="form-group">
        <label>Twitter / X</label>
        <input
          type="text"
          placeholder="https://x.com/mycoin"
          value={formData.twitter}
          onChange={e => updateField('twitter', e.target.value)}
        />
      </div>

      <div className="form-row">
        <div className="form-group form-half">
          <label>Telegram</label>
          <input
            type="text"
            placeholder="https://t.me/mycoin"
            value={formData.telegram}
            onChange={e => updateField('telegram', e.target.value)}
          />
        </div>
        <div className="form-group form-half">
          <label>Discord</label>
          <input
            type="text"
            placeholder="https://discord.gg/mycoin"
            value={formData.discord}
            onChange={e => updateField('discord', e.target.value)}
          />
        </div>
      </div>

      <div className="card-divider"></div>

      <div className="form-group checkbox-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={formData.addMetadata}
            onChange={e => updateField('addMetadata', e.target.checked)}
            readOnly
          />
          <span>On-Chain Metadata (name, logo via IPFS)</span>
        </label>
        <small>Required for wallet logo & Jupiter listing</small>
      </div>

      <div className="form-group checkbox-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={formData.revokeMintAuthority}
            onChange={e => updateField('revokeMintAuthority', e.target.checked)}
          />
          <span>Revoke mint authority after launch</span>
        </label>
        <small>Recommended — fixed supply, shows as trusted on explorers</small>
      </div>

      <div className="card-divider"></div>
      <h3>Liquidity Pool (Raydium → Jupiter)</h3>

      <div className="form-group checkbox-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={formData.addPool}
            disabled // POOL CREATION DISABLED — feature kept in code but turned off
            onChange={e => updateField('addPool', e.target.checked)}
          />
          <span>Create Raydium Liquidity Pool ($1 price in wallet)</span>
          <span className="disabled-badge" title="Pool creation is currently disabled">DISABLED</span>
        </label>
        <small>⚠️ Pool creation is currently disabled. Tokens are created without an automated liquidity pool. You can add liquidity later manually via Raydium / Pump.fun / Jupiter.</small>
      </div>

      {formData.addPool && (
        <div className="form-group pool-config">
          <label>Initial Liquidity (SOL)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.05"
            value={formData.liquiditySol}
            onChange={e => updateField('liquiditySol', e.target.value)}
          />
          <small>
            Min ~0.05 SOL for wallet price. At ${formData.targetPrice || '1'}/token:{' '}
            {formData.liquiditySol && formData.targetPrice && solPrice
              ? `${(parseFloat(formData.liquiditySol) / (parseFloat(formData.targetPrice) / solPrice)).toLocaleString(undefined, { maximumFractionDigits: 2 })} tokens in pool`
              : '...'}
            {' '}— more SOL = stabler $1 price on Jupiter
          </small>
        </div>
      )}

      <button
        className="btn btn-primary"
        onClick={onCalculate}
        disabled={loading || !formData.name || !formData.symbol || !formData.targetPrice || !formData.supply}
      >
        {loading ? 'Calculating...' : 'Calculate Cost'}
      </button>
    </div>
  )
}
