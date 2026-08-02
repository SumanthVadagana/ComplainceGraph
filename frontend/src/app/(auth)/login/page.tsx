"use client"

import { useState } from "react"
import { motion, type Variants } from "framer-motion"
import Link from "next/link"
import { Eye, EyeOff, Cpu, AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/auth-context"

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!email || !password) {
      setError("Please enter your email and password.")
      return
    }
    setIsLoading(true)
    const result = await login(email, password)
    if (!result.success) {
      setError(result.error || "Login failed.")
    }
    setIsLoading(false)
  }

  const handleGoogleSignIn = async () => {
    setError("")
    setIsLoading(true)
    const result = await loginWithGoogle()
    if (!result.success) {
      setError(result.error || "Google login failed.")
    }
    setIsLoading(false)
  }

  const containerVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } },
  }

  const isFirebaseEnabled = !!process.env.NEXT_PUBLIC_FIREBASE_API_KEY

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      {/* Ambient glow backdrop */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-rose-600/10 dark:bg-pink-500/10 blur-[100px]" />
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-md relative z-10"
      >
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-500 flex items-center justify-center shadow-[0_0_20px_rgba(236,72,153,0.5)]">
              <Cpu className="h-4.5 w-4.5 text-white" />
            </div>
            <span className="text-lg font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-400 dark:via-fuchsia-400 dark:to-rose-400">
              ComplianceGraphRAG
            </span>
          </div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">Command Center Login</h1>
          <p className="text-sm text-muted-foreground mt-1 font-mono">Authenticate to access your compliance intelligence</p>
        </div>

        {/* Login Card */}
        <div className="glass-command-panel rounded-3xl border border-rose-500/20 dark:border-pink-500/20 p-8 space-y-5 shadow-[0_0_40px_rgba(236,72,153,0.08)]">

          {/* Error Message */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2.5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-400 text-xs font-mono"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Email */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Email Address</label>
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@yourorg.com"
                className="h-11 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl font-mono text-sm"
                required
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Password</label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-11 pr-11 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl font-mono text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-600 hover:opacity-90 text-white font-bold rounded-xl text-sm uppercase tracking-widest shadow-[0_0_25px_rgba(236,72,153,0.4)] transition-all"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Authenticating...
                </span>
              ) : (
                "Access Command Center"
              )}
            </Button>
          </form>

          {/* Google Login (Shown only if Firebase API key is configured) */}
          {isFirebaseEnabled && (
            <div className="space-y-4">
              <div className="relative flex items-center gap-3 py-1">
                <div className="flex-1 h-px bg-border" />
                <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">or</span>
                <div className="flex-1 h-px bg-border" />
              </div>
              <Button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoading}
                variant="outline"
                className="w-full h-12 border border-border bg-card hover:bg-accent text-foreground font-semibold rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#EA4335"
                    d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.68 1.54 14.98 0 12 0 7.35 0 3.37 2.67 1.39 6.56l3.86 3C6.18 6.94 8.89 5.04 12 5.04z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.81-.07-1.59-.2-2.35H12v4.51h6.48c-.29 1.56-1.17 2.87-2.49 3.75l3.85 3c2.26-2.09 3.65-5.16 3.65-8.91z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.25 14.56c-.25-.75-.39-1.56-.39-2.56s.14-1.81.39-2.56V6.44H1.39C.5 8.22 0 10.22 0 12.5s.5 4.28 1.39 6.06l3.86-3z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.97-1.07 7.96-2.91l-3.85-3c-1.09.73-2.5 1.16-4.11 1.16-3.11 0-5.82-1.9-6.76-4.52H1.39v3.06C3.37 21.33 7.35 24 12 24z"
                  />
                </svg>
                Sign in with Google
              </Button>
            </div>
          )}

          {/* Divider if Firebase is not active */}
          {!isFirebaseEnabled && (
            <div className="relative flex items-center gap-3 py-1">
              <div className="flex-1 h-px bg-border" />
              <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-widest">or</span>
              <div className="flex-1 h-px bg-border" />
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground font-mono">
            No clearance granted?{" "}
            <Link
              href="/signup"
              className="text-rose-600 dark:text-pink-400 font-bold hover:underline underline-offset-2"
            >
              Request Workspace Access
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
