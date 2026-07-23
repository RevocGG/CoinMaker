import React, { useState } from 'react'
import PoolHelp from './PoolHelp'

export default function CreateToken({ onConfirm, loading, disabled, costData, formData, ipfsReady, walletBalance }) {
  const [showHelp, setShowHelp] = useState(false)
  const { poolDetails } = costData || {}
  const hasPool = poolDetails && poolDetails.liquiditySol > 0
  const totalNeeded = hasPool
    ? costData.totalCostSol + poolDetails.liquiditySol
    : costData.totalCostSol
  const hasMetadata = Boolean(formData?.metadataUri)
  const hasLogo = Boolean(formData?.logoFile || formData?.logoPreview)
  const balanceOk = walletBalance != null && walletBalance >= totalNeeded

  const checks = [
    { ok: !disabled, label: 'Wallet connected' },
    { ok: formData?.name && formData?.symbol, label: 'Name & symbol filled' },
    { ok: hasLogo, label: 'Logo added' },
    { ok: hasMetadata || ipfsReady, label: hasMetadata ? 'Metadata URI ready' : 'PINATA_JWT in .env (for IPFS upload)' },
    { ok: balanceOk || walletBalance == null, label: walletBalance != null ? `Balance ≥ ${totalNeeded.toFixed(4)} SOL (have ${walletBalance.toFixed(4)})` : 'Balance check on launch' }
  ]

  return (
    <>
      {showHelp && <PoolHelp onClose={() => setShowHelp(false)} />}
      
      <div className="card card-full">
      <h2>Launch Token</h2>

      <div className="validation-hint">
        <p>Pre-flight checklist:</p>
        <ul className="checklist">
          {checks.map((c, i) => (
            <li key={i} className={c.ok ? 'check-ok' : 'check-fail'}>
              {c.ok ? '✓' : '○'} {c.label}
            </li>
          ))}
        </ul>
        {!ipfsReady && !hasMetadata && (
          <p className="warning">Add <code>PINATA_JWT</code> to <code>.env</code> and restart server, then click &quot;Upload Metadata to IPFS&quot;.</p>
        )}
      </div>

      {costData && (
        <div className="launch-summary">
          <p>
            <span>Token creation fees:</span>
            <strong>{costData.totalCostSol.toFixed(6)} SOL</strong>
            <span className="usd">≈ ${costData.totalCostUsd.toFixed(2)}</span>
          </p>
          {hasPool && (
            <>
              <p>
                <span>+ Liquidity deposit:</span>
                <strong>{poolDetails.liquiditySol} SOL</strong>
                <span className="usd">≈ ${poolDetails.liquidityUsd}</span>
              </p>
              <p style={{ color: '#14F195', fontSize: '0.82rem' }}>
                ⓘ Pool ratio: {poolDetails.poolRatio} → price {poolDetails.initialPricePerToken}/token
              </p>
            </>
          )}
          <p className="launch-total">
            <span>Wallet needs:</span>
            <strong>{totalNeeded.toFixed(6)} SOL</strong>
          </p>
        </div>
      )}

      <div className="launch-info">
        <p>Steps executed automatically:</p>
        <ol>
          <li>Create token mint & ATA</li>
          <li>Mint full supply to your wallet</li>
          <li>Upload metadata to IPFS (logo, name, symbol)</li>
          <li>Add on-chain metadata pointing to IPFS</li>
          <li>Revoke mint authority (fixed supply)</li>
        </ol>
        
        {formData?.addPool && (
          <div className="pool-warning">
            <p>⚠️ <strong>Pool creation is not automated</strong></p>
            <p>After token creation, you'll need to add liquidity manually using:</p>
            <ul>
              <li>Raydium UI (raydium.io)</li>
              <li>Pump.fun (easiest)</li>
              <li>Jupiter (jup.ag)</li>
            </ul>
            <button 
              className="btn btn-info btn-sm" 
              onClick={() => setShowHelp(true)}
              type="button"
            >
              📖 How to Add Liquidity Pool
            </button>
          </div>
        )}
      </div>
      <button
        className="btn btn-success btn-lg"
        onClick={onConfirm}
        disabled={disabled || loading}
      >
        {loading ? 'Validating & Creating...' : disabled ? 'Connect Wallet First' : '🚀 Launch Token'}
      </button>
    </div>
    </>
  )
}
