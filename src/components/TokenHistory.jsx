import React from 'react'

export default function TokenHistory({ tokens, onClear }) {
  if (tokens.length === 0) {
    return (
      <div className="card card-full">
        <h2>Token History</h2>
        <p className="hint">No tokens created yet. Go create your first token!</p>
      </div>
    )
  }

  return (
    <div className="card card-full">
      <div className="card-header">
        <h2>Token History</h2>
        <button className="btn btn-sm btn-danger" onClick={onClear}>Clear All</button>
      </div>
      <div className="token-list">
        {tokens.map((token, i) => (
          <div key={i} className="token-item">
            <div className="token-item-top">
              <div>
                <strong>{token.name}</strong>
                <span className="token-symbol">{token.symbol}</span>
                {token.hadMetadata && <span className="token-badge">Metadata</span>}
                {token.hadPool && <span className="token-badge pool-badge">Pool</span>}
              </div>
              <span className="token-date">
                {new Date(token.createdAt).toLocaleDateString()}
              </span>
            </div>
            <div className="token-item-details">
              <div className="detail-row">
                <span>Mint:</span>
                <code onClick={() => { navigator.clipboard.writeText(token.mintAddress) }}>{token.mintAddress.slice(0, 8)}...{token.mintAddress.slice(-8)}</code>
              </div>
              <div className="detail-row">
                <span>ATA:</span>
                <code onClick={() => { navigator.clipboard.writeText(token.tokenAccount) }}>{token.tokenAccount.slice(0, 8)}...{token.tokenAccount.slice(-8)}</code>
              </div>
              {token.poolAddress && (
                <div className="detail-row">
                  <span>Pool:</span>
                  <code onClick={() => { navigator.clipboard.writeText(token.poolAddress) }}>{token.poolAddress.slice(0, 8)}...{token.poolAddress.slice(-8)}</code>
                </div>
              )}
              <div className="detail-row">
                <span>Supply:</span>
                <span>{(Number(token.supply) / 1e9).toLocaleString()} (raw: {token.supply})</span>
              </div>
              <div className="detail-row">
                <span>Target Price:</span>
                <span>${token.targetPrice}</span>
              </div>
              <div className="detail-row">
                <span>Txs:</span>
                <span>{token.transactions?.length || 4} transactions</span>
              </div>
              <div className="detail-row">
                <span>Links:</span>
                <span className="token-links">
                  <code onClick={() => window.open(`https://solscan.io/token/${token.mintAddress}`, '_blank')}>Solscan ↗</code>
                  {' · '}
                  <code onClick={() => window.open(`https://jup.ag/tokens/${token.mintAddress}`, '_blank')}>Jupiter ↗</code>
                </span>
              </div>
              {token.transactions && token.transactions.length > 0 && (
                <div className="detail-row">
                  <span>First Tx:</span>
                  <code onClick={() => window.open(`https://solscan.io/tx/${token.transactions[0].sig || token.transactions[0]}`, '_blank')}>
                    View ↗
                  </code>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
