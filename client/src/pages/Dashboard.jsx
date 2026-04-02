import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts'
import api from '../api/axios.js'
import { useAuth } from '../context/AuthContext.jsx'
import RiskBadge from '../components/RiskBadge.jsx'

const EMPTY_FORM = {
  hospitalName: '',
  doctorFee: '',
  roomType: 'general',
  roomCharge: '',
  testCount: '',
  testCost: '',
  medicineCost: '',
  totalBill: '',
  expectedBill: '',
}

function StatCard({ label, value, icon, color = 'text-primary' }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</span>
        <span className={`text-xl ${color}`}>{icon}</span>
      </div>
      <p className={`text-3xl font-bold ${color}`}>{value ?? '—'}</p>
    </div>
  )
}

export default function Dashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [bills, setBills] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)

  const fetchBills = useCallback(async () => {
    try {
      const { data } = await api.get('/bills')
      setBills(data.bills ?? data ?? [])
    } catch {
      toast.error('Failed to load bills')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchBills() }, [fetchBills])

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    const required = ['hospitalName', 'doctorFee', 'roomCharge', 'testCount', 'testCost', 'medicineCost', 'totalBill', 'expectedBill']
    if (required.some((k) => !form[k])) {
      toast.error('Please fill in all required fields')
      return
    }
    setSubmitting(true)
    try {
      await api.post('/bills', {
        hospitalName: form.hospitalName,
        doctorFee: Number(form.doctorFee),
        roomType: form.roomType,
        roomCharge: Number(form.roomCharge),
        testCount: Number(form.testCount),
        testCost: Number(form.testCost),
        medicineCost: Number(form.medicineCost),
        totalBill: Number(form.totalBill),
        expectedBill: Number(form.expectedBill),
      })
      toast.success('Bill submitted and analysed!')
      setForm(EMPTY_FORM)
      fetchBills()
    } catch (err) {
      const msg = err?.response?.data?.message || 'Submission failed'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleLogout = () => { logout(); navigate('/login') }

  // Stats
  const totalBills = bills.length
  const highRisk = bills.filter((b) => Number(b.riskScore ?? b.risk_score) > 70).length
  const normalBills = bills.filter((b) => Number(b.riskScore ?? b.risk_score) <= 30).length
  const avgRisk = totalBills
    ? Math.round(bills.reduce((s, b) => s + Number(b.riskScore ?? b.risk_score ?? 0), 0) / totalBills)
    : 0

  // Chart data (last 8 bills)
  const chartData = [...bills].slice(-8).map((b) => ({
    name: b.hospitalName || 'Hospital',
    'Total Bill': Number(b.totalBill ?? b.total_bill ?? 0),
    'Expected Bill': Number(b.expectedBill ?? b.expected_bill ?? 0),
  }))

  const fmt = (n) => n != null ? `$${Number(n).toLocaleString()}` : '—'

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navbar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <span className="font-bold text-slate-800 text-lg">MedGuard</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-500">
              Welcome, <span className="font-semibold text-slate-700">{user?.username || user?.email}</span>
            </span>
            <button onClick={handleLogout} className="btn-secondary text-sm px-3 py-1.5">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Bills" value={totalBills} icon="📋" />
          <StatCard label="High Risk" value={highRisk} icon="⚠️" color="text-danger" />
          <StatCard label="Normal Bills" value={normalBills} icon="✅" color="text-success" />
          <StatCard label="Avg Risk Score" value={`${avgRisk}%`} icon="📊" color="text-warning" />
        </div>

        {/* Submit Bill Form */}
        <div className="card">
          <h2 className="text-lg font-semibold text-slate-800 mb-5 flex items-center gap-2">
            <span className="text-primary">+</span> Submit New Bill for Analysis
          </h2>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
              <div className="sm:col-span-2 lg:col-span-1">
                <label className="label">Hospital Name *</label>
                <input name="hospitalName" className="input" placeholder="City General Hospital" value={form.hospitalName} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Doctor Fee ($) *</label>
                <input name="doctorFee" type="number" min="0" className="input" placeholder="500" value={form.doctorFee} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Room Type</label>
                <select name="roomType" className="input" value={form.roomType} onChange={handleChange}>
                  <option value="general">General</option>
                  <option value="semi-private">Semi-Private</option>
                  <option value="private">Private</option>
                  <option value="icu">ICU</option>
                </select>
              </div>
              <div>
                <label className="label">Room Charge ($) *</label>
                <input name="roomCharge" type="number" min="0" className="input" placeholder="1200" value={form.roomCharge} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Number of Tests *</label>
                <input name="testCount" type="number" min="0" className="input" placeholder="3" value={form.testCount} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Total Test Cost ($) *</label>
                <input name="testCost" type="number" min="0" className="input" placeholder="800" value={form.testCost} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Medicine Cost ($) *</label>
                <input name="medicineCost" type="number" min="0" className="input" placeholder="300" value={form.medicineCost} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Total Bill ($) *</label>
                <input name="totalBill" type="number" min="0" className="input" placeholder="3500" value={form.totalBill} onChange={handleChange} />
              </div>
              <div>
                <label className="label">Expected Bill ($) *</label>
                <input name="expectedBill" type="number" min="0" className="input" placeholder="2800" value={form.expectedBill} onChange={handleChange} />
              </div>
            </div>
            <button type="submit" className="btn-primary flex items-center gap-2" disabled={submitting}>
              {submitting ? <span className="spinner" /> : null}
              {submitting ? 'Analysing…' : 'Submit & Analyse'}
            </button>
          </form>
        </div>

        {/* Chart */}
        {chartData.length > 0 && (
          <div className="card">
            <h2 className="text-lg font-semibold text-slate-800 mb-4">Billed vs Expected (Last 8)</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v / 1000}k`} />
                <Tooltip formatter={(v) => `$${Number(v).toLocaleString()}`} />
                <Legend />
                <Bar dataKey="Total Bill" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Expected Bill" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Bills Table */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-slate-800">Recent Bills</h2>
            {loading && <span className="text-xs text-slate-400 animate-pulse">Loading…</span>}
          </div>

          {!loading && bills.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <p className="text-4xl mb-3">📭</p>
              <p className="font-medium">No bills yet. Submit one above!</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="text-left border-b border-slate-100">
                    {['Date', 'Hospital', 'Total Bill', 'Expected', 'Risk Score', 'Verdict', 'Actions'].map((h) => (
                      <th key={h} className="px-3 py-2.5 text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {bills.map((b) => {
                    const riskScore = b.riskScore ?? b.risk_score ?? 0
                    const verdict = b.verdict ?? (riskScore > 70 ? 'Suspicious' : 'Normal')
                    const id = b._id ?? b.id
                    return (
                      <tr key={id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-3 py-3 text-slate-500 whitespace-nowrap">
                          {b.createdAt ? new Date(b.createdAt).toLocaleDateString() : '—'}
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-800 whitespace-nowrap">{b.hospitalName || '—'}</td>
                        <td className="px-3 py-3 whitespace-nowrap">{fmt(b.totalBill ?? b.total_bill)}</td>
                        <td className="px-3 py-3 whitespace-nowrap">{fmt(b.expectedBill ?? b.expected_bill)}</td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <RiskBadge score={riskScore} />
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            verdict === 'Suspicious' || verdict === 'Fraud'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {verdict}
                          </span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <button
                            onClick={() => navigate(`/bills/${id}`)}
                            className="text-primary text-xs font-medium hover:underline"
                          >
                            View Details →
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
