import React from 'react'

export default function CostBreakdown({ costData, loading, wallet, formData }) {
  if (loading) return <div className="card"><h2>Cost Breakdown</h2><p className="loading">Calculating...</p></div>
  if (!costData) return <div className="card"><h2>Cost Breakdown</h2><p className="hint">Fill form and click Calculate</p></div>

  const { costs, totalCostSol, totalCostUsd, tokenDetails, poolDetails } = costData

  return (
    <div className="card">
      <h2>Cost Breakdown</h2>
      <div className="cost-summary">
        <div className="cost-total">
          <span>Total Cost (fees only)</span>
          <strong>{totalCostSol.toFixed(6)} SOL</strong>
          <small>≈ ${totalCostUsd.toFixed(2)} USD</small>
        </div>
      </div>

      <table className="cost-table">
        <thead>
          <tr><th>Item</th><th>SOL</th><th>USD</th></tr>
        </thead>
        <tbody>
          <tr>
            <td>Rent Exemption</td>
            <td>{costs.rentExemption.sol.toFixed(6)}</td>
            <td>${costs.rentExemption.usd.toFixed(2)}</td>
          </tr>
          <tr>
            <td>Mint + ATA Creation</td>
            <td>{(costs.mintAccount.sol + costs.ataCreation.sol).toFixed(6)}</td>
            <td>${(costs.mintAccount.usd + costs.ataCreation.usd).toFixed(2)}</td>
          </tr>
          <tr>
            <td>Token Minting</td>
            <td>{costs.mintToFee.sol.toFixed(6)}</td>
            <td>${costs.mintToFee.usd.toFixed(2)}</td>
          </tr>
          {costs.metadataCreation.sol > 0 && (
            <tr>
              <td>Metadata Account</td>
              <td>{costs.metadataCreation.sol.toFixed(6)}</td>
              <td>${costs.metadataCreation.usd.toFixed(2)}</td>
            </tr>
          )}
          {costs.poolCreation.sol > 0 && (
            <tr>
              <td>Pool Creation</td>
              <td>{costs.poolCreation.sol.toFixed(6)}</td>
              <td>${costs.poolCreation.usd.toFixed(2)}</td>
            </tr>
          )}
          <tr>
            <td>Transaction Fees</td>
            <td>{costs.txFees.sol.toFixed(6)}</td>
            <td>${costs.txFees.usd.toFixed(2)}</td>
          </tr>
          <tr>
            <td>Platform Fee</td>
            <td>{costs.platformFee.sol.toFixed(6)}</td>
            <td>${costs.platformFee.usd.toFixed(2)}</td>
          </tr>
        </tbody>
      </table>

      <div className="token-preview">
        <h3>Token Preview</h3>
        <div className="token-preview-header">
          {formData?.logoPreview && (
            <img src={formData.logoPreview} alt="" className="token-preview-logo" />
          )}
          <div>
            <div className="preview-row">
              <span>Name:</span>
              <strong>{formData?.name || '-'}</strong>
            </div>
            <div className="preview-row">
              <span>Symbol:</span>
              <strong>${formData?.symbol || '-'}</strong>
            </div>
          </div>
        </div>
        <div className="preview-row">
          <span>Target Price:</span>
          <strong>${tokenDetails.targetPriceUsd}</strong>
        </div>
        <div className="preview-row">
          <span>Price in SOL:</span>
          <strong>{tokenDetails.priceInSol} SOL</strong>
        </div>
        <div className="preview-row">
          <span>Supply:</span>
          <strong>{tokenDetails.supply.toLocaleString()}</strong>
        </div>
        <div className="preview-row">
          <span>Market Cap:</span>
          <strong>${tokenDetails.marketCapUsd.toLocaleString()}</strong>
        </div>
      </div>

      {poolDetails && (
        <div className="pool-preview">
          <h3>Pool Price Setup</h3>
          <div className="preview-row">
            <span>You deposit:</span>
            <strong>{poolDetails.liquiditySol} SOL + {poolDetails.tokensForPool.toLocaleString()} tokens</strong>
          </div>
          <div className="preview-row">
            <span>Pool ratio:</span>
            <strong>{poolDetails.poolRatio}</strong>
          </div>
          <div className="preview-row">
            <span>Implied price:</span>
            <strong>{poolDetails.initialPricePerToken} per token</strong>
          </div>
          <div className="preview-row">
            <span>Pool creation fee:</span>
            <strong>{poolDetails.poolFees.sol.toFixed(6)} SOL</strong>
          </div>
          <div className="preview-row highlight">
            <span>Total needed (fees + liquidity):</span>
            <strong>{(totalCostSol + poolDetails.liquiditySol).toFixed(6)} SOL</strong>
          </div>
          <p className="pool-note">
            After pool creation, your token will appear on Jupiter DEX at the set price. Price is determined by the SOL-to-token ratio in the pool.
          </p>
        </div>
      )}

      {!wallet && <p className="warning">Connect wallet to create token</p>}
    </div>
  )
}
