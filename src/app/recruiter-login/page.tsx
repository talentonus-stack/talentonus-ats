"use client"

import { signIn, getSession } from "next-auth/react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { requestPasswordReset } from "./actions"
import { CheckCircle2 } from "lucide-react"

export default function RecruiterLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [resetMode, setResetMode] = useState(false)
  const [resetSuccess, setResetSuccess] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!email) {
      setError("Please enter your email address")
      return
    }
    setIsResetting(true)
    const res = await requestPasswordReset(email)
    setIsResetting(false)
    if (res.success) {
      setResetSuccess(true)
    } else {
      setError(res.error || "Something went wrong")
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    })

    if (result?.error) {
      setError("Invalid email or password")
      setIsLoading(false)
    } else {
      // Eliminate the massive 8-10s `getSession()` network request block.
      // Force a hard navigation so the Next.js server resolves the SSR routing
      // instantly via the JWT token cookie rather than waiting for a client-side API response.
      window.location.href = "/recruiter";
      // Do NOT set isLoading(false) so the spinner stays active until the page unloads.
    }
  }

  return (
    <div data-portal="recruiter" className="flex h-screen items-center justify-center bg-[#F5F5F5] px-4 relative overflow-hidden">
      <div className="w-full max-w-md animate-fade-in z-10">
        <div className="rounded-2xl bg-[#FFFFFF] border border-[#0D0D0D]/10 p-10 shadow-xl">
          <div className="flex justify-center mb-2">
             <Image
                src="/admin/talentonus-logo.png"
                alt="Talentonus Logo"
                width={1024}
                height={576}
                className="w-full max-w-[260px] h-auto object-contain"
                priority
             />
          </div>
          <p className="mb-8 text-center text-sm font-medium tracking-widest uppercase text-[#D91035]">Recruiter Portal</p>

          {error && <div className="mb-6 p-3 rounded-lg bg-[#D91035]/10 border border-[#D91035]/30 text-[#D91035] text-sm text-center">{error}</div>}

          {resetMode ? (
            resetSuccess ? (
              <div className="text-center space-y-6 animate-fade-in">
                <div className="flex justify-center">
                  <div className="bg-[#D91035]/10 p-3 rounded-full border border-[#D91035]/25">
                    <CheckCircle2 className="w-8 h-8 text-[#D91035]" />
                  </div>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#0D0D0D] mb-2">Request Submitted</h3>
                  <p className="text-sm text-[#676767]">
                    Your password reset request has been submitted successfully. An administrator will review your request and update your password.
                  </p>
                </div>
                <button
                  onClick={() => { setResetMode(false); setResetSuccess(false); setEmail(""); }}
                  className="w-full rounded-lg border border-[#0D0D0D]/15 bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#0D0D0D] hover:border-[#D91035] hover:text-[#D91035] transition-all duration-200"
                >
                  Return to Login
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetRequest} className="space-y-5 animate-fade-in">
                <div>
                  <label className="block text-xs font-medium text-[#676767] uppercase tracking-wider mb-2">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="block w-full rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/15 px-4 py-3 text-sm text-[#0D0D0D] placeholder-[#676767] focus:border-[#D91035] focus:ring-1 focus:ring-[#D91035] transition-all duration-200"
                    placeholder="recruiter@example.com"
                  />
                  <p className="mt-2 text-xs text-[#676767]">Enter your registered email address to request a password reset.</p>
                </div>

                <div className="pt-2 flex flex-col gap-3">
                  <button
                    type="submit"
                    disabled={isResetting}
                    className="w-full rounded-lg bg-[#D91035] px-4 py-3 text-sm font-bold text-[#FFFFFF] hover:brightness-90 transition-all duration-200 disabled:opacity-70"
                  >
                    {isResetting ? "Submitting..." : "Submit Request"}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setResetMode(false); setError(""); }}
                    className="w-full rounded-lg border border-[#0D0D0D]/15 bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#0D0D0D] hover:border-[#D91035] hover:text-[#D91035] transition-all duration-200"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 animate-fade-in">
              <div>
                <label className="block text-xs font-medium text-[#676767] uppercase tracking-wider mb-2">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/15 px-4 py-3 text-[#0D0D0D] placeholder-[#676767] focus:border-[#D91035] focus:ring-1 focus:ring-[#D91035] transition-all duration-200"
                  placeholder="recruiter@example.com"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#676767] uppercase tracking-wider mb-2">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/15 px-4 py-3 text-[#0D0D0D] placeholder-[#676767] focus:border-[#D91035] focus:ring-1 focus:ring-[#D91035] transition-all duration-200"
                  placeholder="••••••••"
                />
              </div>

              <div className="flex items-center justify-end">
                <a href="#" className="text-xs text-[#676767] hover:text-[#D91035] transition-colors" onClick={(e) => { e.preventDefault(); setResetMode(true); setError(""); }}>
                  Forgot password?
                </a>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="mt-6 w-full flex items-center justify-center gap-2 rounded-lg bg-[#D91035] px-4 py-3 text-[#FFFFFF] font-bold hover:brightness-90 transition-all duration-200 disabled:opacity-70"
              >
                {isLoading ? (
                  <span className="w-5 h-5 border-2 border-[#FFFFFF] border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  "Sign In to Portal"
                )}
              </button>
            </form>
          )}

        </div>
      </div>
    </div>
  )
}
