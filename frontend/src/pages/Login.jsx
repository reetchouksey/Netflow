// M1 - Phase 2 - Login.jsx - Wired to POST /api/auth/login

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authStore } from '../utils/auth'

// ── Brand mark (rounded "N") ────────────────────────────────────────────────
function BrandMark({ className = 'w-10 h-10' }) {
  return (
    <div className={`${className} rounded-xl bg-white/15 backdrop-blur flex items-center justify-center ring-1 ring-white/25`}>
      <svg viewBox="0 0 24 24" className="w-1/2 h-1/2 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 19V5l12 14V5" />
      </svg>
    </div>
  )
}

// ── Feature row on the left panel ───────────────────────────────────────────
function Feature({ icon, title }) {
  return (
    <li className="flex items-center gap-3.5">
      <span className="w-10 h-10 rounded-xl bg-white/12 ring-1 ring-white/15 flex items-center justify-center shrink-0 text-white">
        {icon}
      </span>
      <span className="text-[15px] font-medium text-white/90">{title}</span>
    </li>
  )
}

function Login() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '', remember: false })
  const [errors, setErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setForm((p) => ({ ...p, [name]: type === 'checkbox' ? checked : value }))
    setErrors((p) => ({ ...p, [name]: '' }))
    setServerError('')
  }

  const validate = () => {
    const next = {}
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!form.email.trim()) next.email = 'Email is required'
    else if (!emailPattern.test(form.email)) next.email = 'Enter a valid email address'
    if (!form.password) next.password = 'Password is required'
    else if (form.password.length < 6) next.password = 'Password must be at least 6 characters'
    return next
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const v = validate()
    setErrors(v)
    if (Object.keys(v).length > 0) return
    setSubmitting(true)
    setServerError('')
    try {
      await authStore.login(form.email.trim(), form.password)
      navigate('/dashboard')
    } catch (err) {
      setServerError(err.message || 'Login failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-white">
      {/* ── Left branding panel ── */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 relative overflow-hidden px-14 py-12 text-white
                      bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-900">
        {/* Decorative network pattern */}
        <svg className="absolute inset-0 w-full h-full opacity-[0.18] pointer-events-none" viewBox="0 0 400 600" fill="none" preserveAspectRatio="xMidYMid slice">
          <g stroke="white" strokeWidth="1">
            <path d="M-20 120 C 120 60, 260 200, 420 120" />
            <path d="M-20 260 C 140 200, 280 340, 420 260" />
            <path d="M-20 420 C 120 360, 300 480, 420 400" />
          </g>
          <g fill="white">
            <circle cx="80" cy="96" r="3.5" /><circle cx="210" cy="150" r="3" /><circle cx="340" cy="110" r="3.5" />
            <circle cx="120" cy="250" r="3" /><circle cx="300" cy="300" r="3.5" /><circle cx="60" cy="410" r="3" />
            <circle cx="250" cy="440" r="3.5" /><circle cx="360" cy="380" r="3" />
          </g>
        </svg>

        {/* Logo */}
        <div className="relative flex items-center gap-3">
          <BrandMark className="w-11 h-11" />
          <span className="font-bold text-2xl tracking-tight">NetFlow</span>
        </div>

        {/* Hero text */}
        <div className="relative">
          <h2 className="text-4xl xl:text-5xl font-extrabold leading-[1.1] mb-5">
            Streamline workflows.<br />
            Increase efficiency.<br />
            Drive growth.
          </h2>
          <p className="text-blue-100/90 text-[15px] max-w-md leading-relaxed mb-10">
            NetFlow automates your processes, provides real-time insights, and empowers
            your team to achieve more—every single day.
          </p>

          <ul className="space-y-5">
            <Feature
              title="Automate approvals"
              icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
            />
            <Feature
              title="Real-time SLA visibility"
              icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19V13m4 6V9m4 10V5M3 21h18" /></svg>}
            />
            <Feature
              title="Faster decisions"
              icon={<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>}
            />
          </ul>
        </div>

        {/* spacer for flex-between */}
        <div className="relative h-2" />
      </div>

      {/* ── Right form panel ── */}
      <div className="flex flex-1 items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="flex items-center gap-2.5 mb-10 lg:hidden">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 19V5l12 14V5" /></svg>
            </div>
            <span className="font-bold text-gray-900 text-xl">NetFlow</span>
          </div>

          <h1 className="text-3xl font-bold text-gray-900">Welcome back</h1>
          <p className="text-[15px] text-gray-500 mt-1.5 mb-8">Sign in to continue to NetFlow</p>

          {serverError && (
            <div className="mb-5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1.5">
                Email address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-gray-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </span>
                <input
                  id="email" name="email" type="email" autoComplete="email"
                  value={form.email} onChange={handleChange}
                  placeholder="you@example.com"
                  className={`w-full pl-11 pr-4 py-3 rounded-xl border bg-gray-50 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:bg-white transition ${errors.email ? 'border-red-400 focus:ring-red-200' : 'border-gray-200 focus:ring-blue-200 focus:border-blue-400'
                    }`}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-gray-400">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </span>
                <input
                  id="password" name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={form.password} onChange={handleChange}
                  placeholder="Enter your password"
                  className={`w-full pl-11 pr-16 py-3 rounded-xl border bg-gray-50 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:bg-white transition ${errors.password ? 'border-red-400 focus:ring-red-200' : 'border-gray-200 focus:ring-blue-200 focus:border-blue-400'
                    }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-3.5 text-xs font-semibold text-blue-600 hover:text-blue-800"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
            </div>

            {/* Sign in */}
            <button
              type="submit" disabled={submitting}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:from-blue-800 disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold shadow-lg shadow-blue-600/20 transition"
            >
              {submitting ? 'Signing in…' : 'Sign in'}
            </button>

            <button
              type="button"
              className="block text-sm font-medium text-blue-600 hover:text-blue-800"
              onClick={() => setServerError('Please contact your administrator to reset your password.')}
            >
              Forgot password?
            </button>
          </form>

          {/* Administrator access help */}
          <div className="mt-10 pt-6 border-t border-gray-100 flex items-start gap-3">
            <span className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center shrink-0 text-blue-600">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5.121 17.804A13 13 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-gray-800">Administrator access?</p>
              <p className="text-xs text-gray-500 leading-relaxed mt-0.5">
                If you need help accessing your administrator account, please contact your system administrator.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login
