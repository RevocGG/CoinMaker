import React, { useState, useCallback } from 'react'
import toast from 'react-hot-toast'
import bs58 from 'bs58'
import { Keypair } from '@solana/web3.js'

export default function WalletConnect({ wallet, setWallet, onBalance }) {
  const [showModal, setShowModal] = useState(false)
  const [privateKey, setPrivateKey] = useState('')
  const [balanceSol, setBalanceSol] = useState(null)

  const fetchBalance = useCallback(async (pubkey) => {
    try {
      const res = await fetch(`/api/wallet-balance/${pubkey}`)
      const data = await res.json()
      if (data.balanceSol != null) {
        const bal = Number(data.balanceSol)
        setBalanceSol(bal.toFixed(4))
        onBalance?.(bal)
      }
    } catch {
      setBalanceSol(null)
      onBalance?.(null)
    }
  }, [onBalance])

  const handleConnect = useCallback(async () => {
    try {
      let keyBytes
      try {
        keyBytes = bs58.decode(privateKey.trim())
      } catch {
        toast.error('Invalid base58 private key')
        return
      }

      if (keyBytes.length !== 64) {
        toast.error('Invalid key length. Must be 64 bytes.')
        return
      }

      const keypair = Keypair.fromSecretKey(keyBytes)
      const pubkey = keypair.publicKey.toBase58()
      setWallet({
        publicKey: pubkey,
        secretKey: privateKey.trim()
      })
      setShowModal(false)
      setPrivateKey('')
      await fetchBalance(pubkey)
      toast.success('Wallet connected')
    } catch (err) {
      toast.error('Failed to connect: ' + err.message)
    }
  }, [privateKey, setWallet, fetchBalance])

  const handleDisconnect = () => {
    setWallet(null)
    setBalanceSol(null)
    onBalance?.(null)
    toast('Wallet disconnected')
  }

  if (wallet) {
    return (
      <div className="wallet-address">
        <span className="connected-dot"></span>
        <span>{wallet.publicKey.slice(0, 4)}...{wallet.publicKey.slice(-4)}</span>
        {balanceSol && <span className="wallet-balance">{balanceSol} SOL</span>}
        <button className="btn btn-sm" onClick={handleDisconnect}>Disconnect</button>
      </div>
    )
  }

  return (
    <>
      <button className="btn btn-outline" onClick={() => setShowModal(true)}>
        Connect Wallet
      </button>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Connect Wallet</h3>
            <p className="hint">Paste your wallet's base58 private key</p>
            <div className="form-group" style={{ marginTop: 12 }}>
              <input
                type="password"
                placeholder="Your base58 private key..."
                value={privateKey}
                onChange={e => setPrivateKey(e.target.value)}
              />
            </div>
            <p className="warning-text">
              ⚠ Your private key is sent to your local backend only. Never share it.
              For a production app, use Phantom/Solflare browser extension instead.
            </p>
            <div className="modal-actions">
              <button className="btn" onClick={() => setShowModal(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleConnect}
                disabled={!privateKey.trim()}
              >
                Connect
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
