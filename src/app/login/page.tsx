"use client"

import { signIn, getSession } from "next-auth/react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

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
      setError("Invalid credentials")
      setIsLoading(false)
    } else {
      // Instead of waiting for a duplicate client-side network request to /api/auth/session,
      // which causes an 8-10 second bottleneck on serverless cold starts,
      // we can securely rely on the server to resolve the redirect natively on the next load.
      // Or simply do a hard window.location to force the server SSR to evaluate the token.
      window.location.href = "/";
      // Do NOT set isLoading(false) here, so the loader remains spinning until the browser navigates away.
    }
  }

  return (
    <div data-portal="admin" className="flex h-screen items-center justify-center bg-[#F5F5F5] px-4 relative overflow-hidden">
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
          <p className="mb-8 text-center text-sm font-medium tracking-widest uppercase text-[#D91035]">Admin Portal</p>

          {error && <div className="mb-6 p-3 rounded-lg bg-[#D91035]/10 border border-[#D91035]/30 text-[#D91035] text-sm text-center">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-[#676767] uppercase tracking-wider mb-2">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="block w-full rounded-lg bg-[#FFFFFF] border border-[#0D0D0D]/15 px-4 py-3 text-[#0D0D0D] placeholder-[#676767] focus:border-[#D91035] focus:ring-1 focus:ring-[#D91035] transition-all duration-200"
                placeholder="admin@talentonus.com"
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
            <button
              type="submit"
              disabled={isLoading}
              className="mt-6 w-full flex items-center justify-center gap-2 rounded-lg bg-[#D91035] px-4 py-3 text-[#FFFFFF] font-bold hover:brightness-90 transition-all duration-200 disabled:opacity-70"
            >
              {isLoading ? (
                <span className="w-5 h-5 border-2 border-[#FFFFFF] border-t-transparent rounded-full animate-spin"></span>
              ) : (
                "Sign In to Workspace"
              )}
            </button>
          </form>


        </div>
      </div>
    </div>
  )
}
