import React from 'react'

export default function PoolHelp({ onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>💡 How to Add Liquidity Pool</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        
        <div className="modal-body">
          <div className="help-section">
            <h3>🚨 Important: Pool Creation</h3>
            <p>
              Automatic pool creation is currently disabled because Raydium V4 requires 
              creating an <strong>OpenBook Market</strong> first, which costs ~0.5-2 SOL 
              and involves complex setup.
            </p>
          </div>

          <div className="help-section">
            <h3>✅ Easy Alternatives (Recommended)</h3>
            
            <div className="help-option">
              <h4>1. Raydium UI (Best Control)</h4>
              <ol>
                <li>Go to: <a href="https://raydium.io/liquidity/create/" target="_blank" rel="noopener noreferrer">raydium.io/liquidity/create</a></li>
                <li>Connect the same wallet you used to create the token</li>
                <li>Enter your token mint address</li>
                <li>Choose SOL as the pair</li>
                <li>Set your liquidity amount (e.g., 0.1 SOL + tokens)</li>
                <li>Click "Create Pool" and confirm transactions</li>
              </ol>
              <p className="help-note">💰 Cost: ~0.5-2 SOL for market + pool</p>
            </div>

            <div className="help-option">
              <h4>2. Pump.fun (Fastest & Easiest)</h4>
              <ol>
                <li>Go to: <a href="https://pump.fun" target="_blank" rel="noopener noreferrer">pump.fun</a></li>
                <li>Import your existing token (paste mint address)</li>
                <li>Add SOL to create liquidity</li>
                <li>Pump.fun handles market cap & pricing automatically</li>
              </ol>
              <p className="help-note">✨ Pros: Much simpler, cheaper setup</p>
            </div>

            <div className="help-option">
              <h4>3. Jupiter (Alternative)</h4>
              <ol>
                <li>Go to: <a href="https://jup.ag/" target="_blank" rel="noopener noreferrer">jup.ag</a></li>
                <li>Navigate to "Add Liquidity"</li>
                <li>Pair your token with SOL</li>
                <li>Jupiter creates a CPMM pool</li>
              </ol>
            </div>
          </div>

          <div className="help-section">
            <h3>📊 Understanding Pool Pricing</h3>
            <p>
              When you create a liquidity pool, the ratio of tokens to SOL determines the price:
            </p>
            <code>
              Price per token = SOL deposited / Tokens deposited
            </code>
            <p className="help-example">
              Example: If you deposit <strong>0.1 SOL + 100,000 tokens</strong>, 
              initial price ≈ <strong>$0.0001 per token</strong> (if SOL = $100)
            </p>
          </div>

          <div className="help-section">
            <h3>🛠️ After Creating the Pool</h3>
            <ul>
              <li>✅ Your token will show price in wallets (Phantom, Solflare)</li>
              <li>✅ Token becomes tradeable on Jupiter aggregator</li>
              <li>✅ Shows on DEX screeners (DexScreener, Birdeye)</li>
              <li>⏱️ May take 5-30 minutes to propagate across platforms</li>
            </ul>
          </div>

          <div className="help-section help-warning">
            <h3>⚠️ Important Notes</h3>
            <ul>
              <li>Higher liquidity = more stable price, less slippage</li>
              <li>You can add more liquidity later</li>
              <li>Removing liquidity affects token price</li>
              <li>Always keep some SOL for transaction fees</li>
            </ul>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-primary" onClick={onClose}>Got it!</button>
        </div>
      </div>
    </div>
  )
}
