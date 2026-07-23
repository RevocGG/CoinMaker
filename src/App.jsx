import React, { useState, useCallback, useEffect } from 'react'
import toast from 'react-hot-toast'
import TokenForm from './components/TokenForm'
import CostBreakdown from './components/CostBreakdown'
import CreateToken from './components/CreateToken'
import TokenHistory from './components/TokenHistory'
import WalletConnect from './components/WalletConnect'

const API_BASE = '/api'

export default function App() {
  const [tab, setTab] = useState('create')
  const [formData, setFormData] = useState({
    name: '',
    symbol: '',
    decimals: 6,
    supply: '50000000000',
    targetPrice: '1',
    logoFile: null,
    logoUrl: '',
    logoPreview: null,
    metadataUri: '',
    description: '',
    website: '',
    twitter: '',
    telegram: '',
    discord: '',
    addMetadata: true,
    addPool: false, // POOL CREATION DISABLED — feature kept in code but turned off
    revokeMintAuthority: true,
    liquiditySol: '0.05'
  })
  const [ipfsReady, setIpfsReady] = useState(null)
  const [costData, setCostData] = useState(null)
  const [solPrice, setSolPrice] = useState(0)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [wallet, setWallet] = useState(null)
  const [walletBalance, setWalletBalance] = useState(null)
  const [tokens, setTokens] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cm_tokens') || '[]')
    } catch { return [] }
  })

  useEffect(() => {
    fetch(`${API_BASE}/sol-price`)
      .then(r => r.json())
      .then(d => setSolPrice(d.solPrice))
      .catch(() => {})
    fetch(`${API_BASE}/ipfs-status`)
      .then(r => r.json())
      .then(d => setIpfsReady(d.configured))
      .catch(() => setIpfsReady(false))
  }, [])

  const updateField = useCallback((field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }, [])

  const uploadMetadata = useCallback(async (overrides = {}) => {
    const data = { ...formData, ...overrides }
    const hasLogo = data.logoFile || (data.logoUrl && data.logoUrl.startsWith('http'))
    if (!hasLogo) {
      toast.error('Add a logo (file or URL) first')
      return null
    }
    if (!data.name || !data.symbol) {
      toast.error('Enter name and symbol before uploading metadata')
      return null
    }

    setUploading(true)
    try {
      const form = new FormData()
      if (data.logoFile) form.append('image', data.logoFile)
      form.append('name', data.name)
      form.append('symbol', data.symbol)
      form.append('description', data.description || '')
      if (!data.logoFile && data.logoUrl) form.append('imageUrl', data.logoUrl)
      if (data.website) form.append('website', data.website)
      if (data.twitter) form.append('twitter', data.twitter)
      if (data.telegram) form.append('telegram', data.telegram)
      if (data.discord) form.append('discord', data.discord)

      const res = await fetch(`${API_BASE}/upload-metadata`, { method: 'POST', body: form })
      const result = await res.json()
      if (result.success) {
        updateField('metadataUri', result.metadataUri)
        updateField('logoUrl', result.imageUrl)
        toast.success('Metadata uploaded to IPFS — ready for wallet & Jupiter')
        return result.metadataUri
      }
      toast.error(result.error || 'Metadata upload failed')
      return null
    } catch (err) {
      toast.error('Metadata upload failed')
      return null
    } finally {
      setUploading(false)
    }
  }, [formData, updateField])

  const handleLogoUpload = useCallback(async (file) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => updateField('logoPreview', e.target.result)
    reader.readAsDataURL(file)
    updateField('logoFile', file)
    toast.success('Logo selected — upload metadata after filling name & symbol')
  }, [updateField])

  const calculateCost = useCallback(async (data) => {
    setLoading(true)
    try {
      const payload = {
        supply: data.supply || formData.supply,
        decimals: data.decimals ?? formData.decimals,
        initialPrice: parseFloat(data.targetPrice || formData.targetPrice),
        addMetadata: data.addMetadata ?? formData.addMetadata,
        addPool: data.addPool ?? formData.addPool,
        liquiditySol: data.liquiditySol || formData.liquiditySol
      }
      const res = await fetch(`${API_BASE}/calculate-cost`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const result = await res.json()
      if (result.error) toast.error(result.error)
      else setCostData(result)
    } catch (err) {
      toast.error('Failed to calculate cost')
    }
    setLoading(false)
  }, [formData])

  const handleCalculate = () => calculateCost(formData)

  const handleCreate = async () => {
    if (!wallet?.secretKey) {
      toast.error('Connect wallet first')
      return
    }

    let metadataUri = formData.metadataUri
    if (!metadataUri && formData.logoUrl?.includes('/ipfs/') && formData.logoUrl.endsWith('.json')) {
      metadataUri = formData.logoUrl
    }
    if (!metadataUri) {
      metadataUri = await uploadMetadata()
      if (!metadataUri) return
    }

    // Run pre-flight validation
    setLoading(true)
    try {
      const valRes = await fetch(`${API_BASE}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secretKey: wallet.secretKey,
          name: formData.name,
          symbol: formData.symbol,
          decimals: formData.decimals,
          supply: formData.supply,
          uri: metadataUri || formData.metadataUri || '',
          targetPrice: formData.targetPrice,
          addPool: formData.addPool,
          liquiditySol: formData.liquiditySol
        })
      })
      const validation = await valRes.json()

      // Show warnings
      if (validation.warnings && validation.warnings.length > 0) {
        validation.warnings.forEach(w => toast(w, { icon: '⚠', duration: 6000 }))
      }

      // Check for errors
      if (!validation.valid) {
        validation.errors.forEach(e => toast.error(e))
        setLoading(false)
        return
      }

      // Show balance info
      if (validation.wallet) {
        toast(`Balance: ${validation.wallet.balanceSol} SOL`)
      }
    } catch (err) {
      toast.error('Validation failed: ' + err.message)
      setLoading(false)
      return
    }

    try {
      const res = await fetch(`${API_BASE}/create-token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secretKey: wallet.secretKey,
          name: formData.name,
          symbol: formData.symbol,
          decimals: formData.decimals,
          supply: formData.supply,
          uri: metadataUri || formData.metadataUri || '',
          description: formData.description,
          website: formData.website,
          twitter: formData.twitter,
          telegram: formData.telegram,
          discord: formData.discord,
          addPool: formData.addPool,
          liquiditySol: formData.liquiditySol,
          targetPrice: formData.targetPrice,
          revokeMintAuthority: formData.revokeMintAuthority
        })
      })
      const result = await res.json()
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success(`Token created in ${result.duration}`)
        const newToken = {
          ...result,
          name: formData.name,
          symbol: formData.symbol,
          logoUrl: formData.logoUrl,
          createdAt: new Date().toISOString(),
          targetPrice: formData.targetPrice,
          hadMetadata: formData.addMetadata,
          hadPool: formData.addPool
        }
        const updated = [newToken, ...tokens]
        setTokens(updated)
        localStorage.setItem('cm_tokens', JSON.stringify(updated))
        setTab('history')
      }
    } catch (err) {
      toast.error('Token creation failed: ' + err.message)
    }
    setLoading(false)
  }

  const clearHistory = () => {
    setTokens([])
    localStorage.removeItem('cm_tokens')
    toast.success('History cleared')
  }

  return (
    <div className="app">
      <header className="header">
        <h1>🪙 CoinMaker</h1>
        <span className="sol-price">SOL: ${solPrice.toFixed(2)}</span>
        <WalletConnect wallet={wallet} setWallet={setWallet} onBalance={setWalletBalance} />
      </header>

      <nav className="tabs">
        <button className={tab === 'create' ? 'active' : ''} onClick={() => setTab('create')}>Create Token</button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>History ({tokens.length})</button>
      </nav>

      <main className="main">
        {tab === 'create' && (
          <div className="grid">
            <TokenForm
              formData={formData}
              updateField={updateField}
              onCalculate={handleCalculate}
              loading={loading}
              uploading={uploading}
              onLogoUpload={handleLogoUpload}
              onUploadMetadata={() => uploadMetadata()}
              ipfsReady={ipfsReady}
              solPrice={solPrice}
            />
            <CostBreakdown
              costData={costData}
              loading={loading}
              wallet={wallet}
              formData={formData}
            />
            {costData && (
              <CreateToken
                onConfirm={handleCreate}
                loading={loading}
                disabled={!wallet}
                costData={costData}
                formData={formData}
                ipfsReady={ipfsReady}
                walletBalance={walletBalance}
              />
            )}
          </div>
        )}

        {tab === 'history' && (
          <TokenHistory tokens={tokens} onClear={clearHistory} />
        )}
      </main>
    </div>
  )
}
