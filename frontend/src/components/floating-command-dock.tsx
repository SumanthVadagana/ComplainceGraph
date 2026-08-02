"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  LayoutDashboard,
  MessageSquare,
  UploadCloud,
  Network,
  LogOut,
  User,
  Terminal,
  ChevronDown,
} from "lucide-react"
import { useAuth } from "@/context/auth-context"
import { ThemeToggle } from "@/components/theme-toggle"

interface NavItem {
  title: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
}

const navItems: NavItem[] = [
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { title: "Ask GraphRAG", href: "/ask", icon: MessageSquare, badge: "HUD" },
  { title: "Upload Docs", href: "/upload", icon: UploadCloud },
  { title: "Knowledge Matrix", href: "/graph", icon: Network, badge: "Graph" },
]

export function FloatingCommandDock() {
  const pathname = usePathname()
  const { user, logout } = useAuth()
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [fastApiConnected, setFastApiConnected] = useState(true)

  useEffect(() => {
    const checkHealth = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1"
        const res = await fetch(`${apiUrl}/health`, { signal: AbortSignal.timeout(3000) })
        setFastApiConnected(res.ok)
      } catch {
        setFastApiConnected(false)
      }
    }
    checkHealth()
  }, [])

  return (
    <header className="fixed top-5 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
      <motion.nav
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="pointer-events-auto flex items-center justify-between gap-4 px-4 py-2.5 rounded-2xl glass-command-pill border border-rose-500/40 dark:border-pink-500/40 shadow-[0_10px_35px_rgba(0,0,0,0.4)] max-w-6xl w-full"
      >
        {/* Brand Logo & Telemetry Pill */}
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <div className="p-2 rounded-xl bg-gradient-to-br from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-600 text-white font-bold shadow-[0_0_15px_rgba(236,72,153,0.4)] group-hover:scale-105 transition-transform duration-300">
              <Terminal className="h-4 w-4" />
            </div>
            <div className="flex flex-col">
              <span className="font-extrabold text-sm tracking-wider uppercase bg-clip-text text-transparent bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600 dark:from-pink-400 dark:via-fuchsia-400 dark:to-rose-400">
                ComplianceRAG
              </span>
              <span className="text-[9px] text-rose-600 dark:text-pink-400 font-mono tracking-widest uppercase">
                Command HUD v1.0
              </span>
            </div>
          </Link>

          {/* Telemetry Status Indicator */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono">
            <span
              className={`h-2 w-2 rounded-full ${
                fastApiConnected ? "bg-emerald-500 animate-pulse shadow-[0_0_8px_#10b981]" : "bg-rose-500"
              }`}
            />
            <span className="text-zinc-700 dark:text-zinc-300">
              API: <strong className={fastApiConnected ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}>{fastApiConnected ? "ONLINE" : "OFFLINE"}</strong>
            </span>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900/80 border border-zinc-200 dark:border-zinc-800">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (pathname === "/" && item.href === "/dashboard")
            const Icon = item.icon

            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={`relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition-all duration-300 ${
                    isActive
                      ? "text-rose-700 dark:text-pink-300 bg-rose-500/15 dark:bg-pink-500/20 border border-rose-500/40 dark:border-pink-500/40 shadow-[0_0_12px_rgba(236,72,153,0.25)]"
                      : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-rose-600 dark:text-pink-400" : "text-zinc-400"}`} />
                  <span className="hidden md:inline">{item.title}</span>

                  {item.badge && (
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-bold tracking-wider ${
                        isActive
                          ? "bg-rose-500/20 dark:bg-pink-500/30 text-rose-800 dark:text-pink-200 border border-rose-400/40 dark:border-pink-400/40"
                          : "bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
              </Link>
            )
          })}
        </div>

        {/* Right Controls: Theme Toggle & User Menu */}
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-8 w-8" />

          {/* User Profile Dropdown */}
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2 p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-rose-500/40 dark:hover:border-pink-500/40 transition-colors text-left"
            >
              <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                {user?.name ? user.name.slice(0, 1).toUpperCase() : <User className="h-3 w-3" />}
              </div>
              <span className="hidden sm:inline text-xs font-medium text-zinc-800 dark:text-zinc-200 max-w-[100px] truncate">
                {user?.name || "Operator"}
              </span>
              <ChevronDown className="h-3 w-3 text-zinc-400" />
            </button>

            <AnimatePresence>
              {userMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-56 rounded-xl glass-command-panel p-2 space-y-1 shadow-2xl border border-rose-500/40 dark:border-pink-500/40 text-xs z-50"
                >
                  <div className="px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800 space-y-1">
                    <p className="font-bold text-zinc-900 dark:text-zinc-100 truncate">{user?.name || "Operator"}</p>
                    <p className="text-[10px] text-rose-600 dark:text-pink-400 font-mono truncate">{user?.email || ""}</p>
                    {user?.role && (
                      <p className="text-[10px] text-muted-foreground font-mono truncate">
                        <span className="text-fuchsia-600 dark:text-fuchsia-400 font-bold">{user.role}</span>
                        {user.organization ? ` · ${user.organization}` : ""}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setUserMenuOpen(false)
                      logout()
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left font-medium"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Disconnect Clearance
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.nav>
    </header>
  )
}
