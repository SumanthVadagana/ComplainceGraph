"use client"

import { useState } from "react"
import { motion, type Variants } from "framer-motion"
import Link from "next/link"
import { Eye, EyeOff, Cpu, AlertCircle, Loader2, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth, type SignupData } from "@/context/auth-context"

const ROLES = ["Chief Compliance Officer", "Auditor", "Risk Analyst", "Security Engineer", "Legal Counsel"]

export default function SignupPage() {
  const { signup } = useAuth()
  const [form, setForm] = useState<SignupData>({
    name: "",
    email: "",
    password: "",
    organization: "",
    role: "Auditor",
  })
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [passwordStrength, setPasswordStrength] = useState(0)

  const calcStrength = (pwd: string) => {
    let score = 0
    if (pwd.length >= 8) score++
    if (/[A-Z]/.test(pwd)) score++
    if (/[0-9]/.test(pwd)) score++
    if (/[^A-Za-z0-9]/.test(pwd)) score++
    return score
  }

  const strengthLabels = ["", "Weak", "Fair", "Good", "Strong"]
  const strengthColors = ["", "text-rose-500", "text-amber-500", "text-yellow-500", "text-emerald-500"]
  const strengthBarColors = ["", "bg-rose-500", "bg-amber-500", "bg-yellow-500", "bg-emerald-500"]

  const handlePasswordChange = (val: string) => {
    setForm((f) => ({ ...f, password: val }))
    setPasswordStrength(calcStrength(val))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!form.name || !form.email || !form.password) {
      setError("Please fill in all required fields.")
      return
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.")
      return
    }
    setIsLoading(true)
    const result = await signup(form)
    if (!result.success) {
      setError(result.error || "Signup failed.")
    }
    setIsLoading(false)
  }

  const containerVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" } },
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-rose-600/10 dark:bg-pink-500/10 blur-[100px]" />
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-lg relative z-10"
      >
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-500 flex items-center justify-center shadow-[0_0_20px_rgba(236,72,153,0.5)]">
              <Cpu className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-400 dark:via-fuchsia-400 dark:to-rose-400">
              ComplianceGraphRAG
            </span>
          </div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">Request Workspace Access</h1>
          <p className="text-sm text-muted-foreground mt-1 font-mono">Provision your compliance intelligence operator seat</p>
        </div>

        {/* Signup Card */}
        <div className="glass-command-panel rounded-3xl border border-rose-500/20 dark:border-pink-500/20 p-8 space-y-5 shadow-[0_0_40px_rgba(236,72,153,0.08)]">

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
            {/* Name & Organization */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Full Name *</label>
                <Input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Alice Johnson"
                  className="h-10 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl font-mono text-sm"
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Organization</label>
                <Input
                  value={form.organization}
                  onChange={(e) => setForm((f) => ({ ...f, organization: e.target.value }))}
                  placeholder="ACME Corp"
                  className="h-10 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl font-mono text-sm"
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Email Address *</label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="operator@yourorg.com"
                className="h-11 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl font-mono text-sm"
                required
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Password *</label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-11 pr-11 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl font-mono text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.password.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-all ${
                          i <= passwordStrength ? strengthBarColors[passwordStrength] : "bg-muted"
                        }`}
                      />
                    ))}
                  </div>
                  <p className={`text-[10px] font-mono font-bold ${strengthColors[passwordStrength]}`}>
                    {strengthLabels[passwordStrength]}
                  </p>
                </div>
              )}
            </div>

            {/* Role Selector */}
            <div className="space-y-2">
              <label className="text-xs font-mono font-bold uppercase tracking-widest text-muted-foreground">Compliance Role</label>
              <div className="flex flex-wrap gap-2">
                {ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, role: r }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium border transition-all ${
                      form.role === r
                        ? "bg-rose-500/20 dark:bg-pink-500/20 border-rose-500/60 dark:border-pink-500/60 text-rose-700 dark:text-pink-300 shadow-[0_0_10px_rgba(236,72,153,0.25)]"
                        : "bg-card border-border text-muted-foreground hover:border-rose-500/30 dark:hover:border-pink-500/30"
                    }`}
                  >
                    {form.role === r && <CheckCircle2 className="inline h-3 w-3 mr-1" />}
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-12 bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-600 hover:opacity-90 text-white font-bold rounded-xl text-sm uppercase tracking-widest shadow-[0_0_25px_rgba(236,72,153,0.4)] transition-all mt-2"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Provisioning Workspace...
                </span>
              ) : (
                "Provision Access"
              )}
            </Button>
          </form>

          <p className="text-center text-xs text-muted-foreground font-mono pt-1">
            Already have clearance?{" "}
            <Link
              href="/login"
              className="text-rose-600 dark:text-pink-400 font-bold hover:underline underline-offset-2"
            >
              Login to Command Center
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
