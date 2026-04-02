import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import api from '../api/axios.js'
import RiskBadge from '../components/RiskBadge.jsx'

const SEVERITY_STYLES = {
  high: 'bg-red-100 text-red-700 border border-red-200',
  medium: 'bg-amber-100 text-amber-700 border border-amber-200',
  low: 'bg-sky-100 text-sky-700 border border-sky-200',
}

function RiskGauge({ score }) {
  const pct = Math.min(100, Math.max(0, Number(score) || 0))
  const color = pct <= 30 ? '#10b981' : pct <= 70 ? '#f59e0b' : '#ef4444'
  return (
    <div className="mt-2">
      <div className="flex justify-between text-xs text-slate-500 mb-1">
        <span>0</span>
        <span className="font-semibold" style={{ color }}>{pct}</span>
        <span>100</span>
      </div>
      <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-4 rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <div className="flex justify-between text-xs text-slate-400 mt-1">
        <span>Safe</span>
        <span>Medium</span>
        <span>High Risk</span>
      </div>
    </div>
  )
}

export default function BillDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [bill, setBill] = useState(null)
  const [loading, setLoading] = useState(true)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    api.get(`/bills/${id}`)
      .then(({ data }) => setBill(data.bill ?? data))
      .catch(() => toast.error('Failed to load bill details'))
      .finally(() => setLoading(false))
  }, [id])

  const handleDownload = async () => {
    setDownloading(true)
    try {
      const res = await api.get(`/bills/${id}/report`, { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `medguard-report-${id}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Report download failed')
    } finally {
      setDownloading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-slate-500 text-sm">Loading bill details…</p>
        </div>
      </div>
    )
  }

  if (!bill) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <p className="text-5xl mb-4">😕</p>
          <p className="text-slate-600 font-medium mb-4">Bill not found</p>
          <button onClick={() => navigate('/dashboard')} className="btn-primary">Back to Dashboard</button>
        </div>
      </div>
    )
  }

  const riskScore = bill.riskScore ?? bill.risk_score ?? 0
  const prediction = bill.mlPrediction ?? bill.ml_prediction ?? bill.prediction ?? {}
  const flags = bill.ruleFlags ?? bill.rule_flags ?? bill.flags ?? []
  const featureImportance = bill.featureImportance ?? bill.feature_importance ?? prediction.featureImportance ?? []
  const anomalies = bill.anomalies ?? []
  const verdict = bill.verdict ?? (riskScore > 70 ? 'Suspicious' : 'Normal')
  const isFraud = verdict === 'Suspicious' || verdict === 'Fraud'

  const fmt = (n) => n != null ? `$${Number(n).toLocaleString()}` : '—'

  const breakdown = [
    { label: 'Hospital', value: bill.hospitalName || '—' },
    { label: 'Room Type', value: bill.roomType || '—' },
    { label: 'Doctor Fee', value: fmt(bill.doctorFee ?? bill.doctor_fee) },
    { label: 'Room Charge', value: fmt(bill.roomCharge ?? bill.room_charge) },
    { label: 'Tests Performed', value: bill.testCount ?? bill.test_count ?? '—' },
    { label: 'Test Cost', value: fmt(bill.testCost ?? bill.test_cost) },
    { label: 'Medicine Cost', value: fmt(bill.medicineCost ?? bill.medicine_cost) },
    { label: 'Total Bill', value: fmt(bill.totalBill ?? bill.total_bill) },
    { label: 'Expected Bill', value: fmt(bill.expectedBill ?? bill.expected_bill) },
  ]

  const chartData = featureImportance.map((f) => ({
    name: f.feature ?? f.name ?? f.key ?? 'Feature',
    value: Number(((f.importance ?? f.value ?? 0) * 100).toFixed(1)),
  })).sort((a, b) => b.value - a.value).slice(0, 8)

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navbar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')} className="btn-secondary text-sm px-3 py-1.5 flex items-center gap-1.5">
            ← Dashboard
          </button>
          <span className="text-slate-400">/</span>
          <span className="text-sm font-medium text-slate-600">Bill Detail</span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {/* Title Row */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">{bill.hospitalName || 'Bill Analysis'}</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {bill.createdAt ? new Date(bill.createdAt).toLocaleString() : ''}
              <span className="ml-2 font-mono text-xs text-slate-400">{id}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={handleDownload} disabled={downloading} className="btn-secondary flex items-center gap-2 text-sm">
              {downloading ? <span className="spinner border-slate-400 border-t-slate-700" /> : '⬇'}
              {downloading ? 'Generating…' : 'Download PDF Report'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Bill Breakdown */}
            <div className="card">
              <h2 className="text-base font-semibold text-slate-800 mb-4">Bill Breakdown</h2>
              <div className="divide-y divide-slate-50">
                {breakdown.map(({ label, value }) => (
                  <div key={label} className="flex justify-between py-2.5 text-sm">
                    <span className="text-slate-500">{label}</span>
                    <span className="font-medium text-slate-800">{value}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Rule Flags */}
            {flags.length > 0 && (
              <div className="card">
                <h2 className="text-base font-semibold text-slate-800 mb-4">Rule Engine Flags</h2>
                <div className="space-y-2">
                  {flags.map((flag, i) => {
                    const sev = (flag.severity ?? 'low').toLowerCase()
                    return (
                      <div key={i} className={`flex items-start gap-3 rounded-lg p-3 text-sm ${SEVERITY_STYLES[sev] || SEVERITY_STYLES.low}`}>
                        <span className="font-semibold capitalize shrink-0">{sev}</span>
                        <span>{flag.message ?? flag.description ?? flag.rule ?? JSON.stringify(flag)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Anomalies */}
            {anomalies.length > 0 && (
              <div className="card">
                <h2 className="text-base font-semibold text-slate-800 mb-4">Anomaly Details</h2>
                <ul className="space-y-2">
                  {anomalies.map((a, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-slate-600">
                      <span className="text-amber-500 mt-0.5">⚠</span>
                      <span>{typeof a === 'string' ? a : a.description ?? a.message ?? JSON.stringify(a)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Feature Importance Chart */}
            {chartData.length > 0 && (
              <div className="card">
                <h2 className="text-base font-semibold text-slate-800 mb-4">Feature Importance</h2>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={100} />
                    <Tooltip formatter={(v) => `${v}%`} />
                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                      {chartData.map((_, index) => (
                        <Cell key={index} fill={index === 0 ? '#0ea5e9' : '#bae6fd'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Right column */}
          <div className="space-y-6">
            {/* ML Prediction */}
            <div className="card">
              <h2 className="text-base font-semibold text-slate-800 mb-4">ML Prediction</h2>
              <div className="text-center py-4">
                <div className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-lg font-bold ${
                  isFraud ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {isFraud ? '🚨 Suspicious' : '✅ Normal'}
                </div>
                {prediction.confidence != null && (
                  <p className="text-xs text-slate-400 mt-3">
                    Confidence: <span className="font-semibold text-slate-600">{(prediction.confidence * 100).toFixed(1)}%</span>
                  </p>
                )}
                {prediction.model != null && (
                  <p className="text-xs text-slate-400 mt-1">Model: {prediction.model}</p>
                )}
              </div>
            </div>

            {/* Risk Score */}
            <div className="card">
              <h2 className="text-base font-semibold text-slate-800 mb-2">Risk Score</h2>
              <div className="flex items-center gap-2 mb-2">
                <RiskBadge score={riskScore} />
              </div>
              <RiskGauge score={riskScore} />
            </div>

            {/* Summary */}
            <div className="card bg-slate-800 text-white">
              <h2 className="text-base font-semibold mb-3">Quick Summary</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Total Billed</dt>
                  <dd className="font-semibold">{fmt(bill.totalBill ?? bill.total_bill)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Expected</dt>
                  <dd className="font-semibold">{fmt(bill.expectedBill ?? bill.expected_bill)}</dd>
                </div>
                <div className="flex justify-between border-t border-slate-700 pt-2">
                  <dt className="text-slate-400">Discrepancy</dt>
                  <dd className={`font-semibold ${
                    Number(bill.totalBill ?? 0) > Number(bill.expectedBill ?? 0) ? 'text-red-400' : 'text-emerald-400'
                  }`}>
                    {fmt(Math.abs(Number(bill.totalBill ?? bill.total_bill ?? 0) - Number(bill.expectedBill ?? bill.expected_bill ?? 0)))}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Flags Raised</dt>
                  <dd className="font-semibold">{flags.length}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
