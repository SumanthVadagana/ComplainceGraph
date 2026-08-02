"use client"

import { useState, useEffect } from "react"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import {
  Bell,
  LogOut,
  User,
  ChevronDown,
  ShieldCheck,
  Cpu,
} from "lucide-react"
import { useAuth } from "@/context/auth-context"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Compliance Dashboard", subtitle: "Real-time telemetry & bento radar" },
  "/ask": { title: "Ask GraphRAG", subtitle: "Multi-hop regulatory intelligence" },
  "/upload": { title: "Upload & Process", subtitle: "Document ingestion pipeline" },
  "/graph": { title: "Knowledge Graph", subtitle: "Node matrix explorer · Neo4j" },
  "/settings": { title: "Settings", subtitle: "Workspace & integration configuration" },
}

export function TopNavbar() {
  const { user, logout } = useAuth()
  const pathname = usePathname()
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [apiOnline, setApiOnline] = useState(true)

  const pageInfo = PAGE_TITLES[pathname] ?? { title: "ComplianceRAG", subtitle: "Command Center" }

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("http://localhost:8000/api/v1/health", { signal: AbortSignal.timeout(3000) })
        setApiOnline(res.ok)
      } catch {
        setApiOnline(false)
      }
    }
    check()
  }, [pathname])

  const notifications = [
    { id: 1, text: "GDPR Article 5 audit completed", time: "2m ago", type: "success" },
    { id: 2, text: "SOC2 gap detected in CC6.1", time: "14m ago", type: "warning" },
    { id: 3, text: "New policy document indexed", time: "1h ago", type: "info" },
  ]

  return (
    <header className="h-14 flex items-center justify-between px-4 sm:px-6 border-b border-border bg-white/97 dark:bg-zinc-950/97 backdrop-blur-xl shrink-0 z-30">
      {/* Left: Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="min-w-0 hidden sm:block">
          <motion.h1
            key={pathname}
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[13px] font-bold text-foreground truncate leading-tight"
          >
            {pageInfo.title}
          </motion.h1>
          <motion.p
            key={`${pathname}-sub`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.06 }}
            className="text-[10px] font-mono text-muted-foreground truncate leading-tight"
          >
            {pageInfo.subtitle}
          </motion.p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* API Status pill */}
        <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-mono transition-colors ${
          apiOnline
            ? "bg-emerald-500/8 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
            : "bg-rose-500/8 border-rose-500/20 text-rose-600 dark:text-rose-400"
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${apiOnline ? "bg-emerald-500 animate-pulse shadow-[0_0_4px_#10b981]" : "bg-rose-500"}`} />
          <span className="font-bold">{apiOnline ? "API LIVE" : "API DOWN"}</span>
        </div>

        {/* DB Status pill */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-border text-[10px] font-mono">
          <ShieldCheck className="h-3 w-3 text-fuchsia-600 dark:text-fuchsia-400" />
          <span className="text-fuchsia-600 dark:text-fuchsia-400 font-bold">JWT AUTH</span>
        </div>

        {/* Theme Toggle */}
        <ThemeToggle className="h-8 w-8" />

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => { setNotificationsOpen(!notificationsOpen); setUserMenuOpen(false) }}
            className="relative h-8 w-8 flex items-center justify-center rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-border hover:border-rose-500/40 dark:hover:border-pink-500/40 transition-colors"
          >
            <Bell className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 dark:bg-pink-400 border border-white dark:border-zinc-950" />
          </button>

          <AnimatePresence>
            {notificationsOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-72 rounded-2xl bg-white dark:bg-zinc-950 border border-border shadow-2xl overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-border">
                  <p className="text-xs font-bold text-foreground">Compliance Alerts</p>
                  <p className="text-[10px] font-mono text-muted-foreground">3 unread notifications</p>
                </div>
                <div className="divide-y divide-border">
                  {notifications.map((n) => (
                    <div key={n.id} className="px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer">
                      <p className="text-xs font-medium text-foreground">{n.text}</p>
                      <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{n.time}</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* User Menu */}
        <div className="relative">
          <button
            onClick={() => { setUserMenuOpen(!userMenuOpen); setNotificationsOpen(false) }}
            className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-border hover:border-rose-500/40 dark:hover:border-pink-500/40 transition-colors"
          >
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-rose-600 to-pink-500 dark:from-pink-500 dark:to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold shadow-[0_0_8px_rgba(236,72,153,0.4)]">
              {user?.name ? user.name[0].toUpperCase() : <User className="h-3 w-3" />}
            </div>
            <span className="hidden sm:inline text-xs font-semibold text-foreground max-w-[90px] truncate">{user?.name || "Operator"}</span>
            <ChevronDown className="h-3 w-3 text-muted-foreground" />
          </button>

          <AnimatePresence>
            {userMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-zinc-950 border border-border shadow-2xl overflow-hidden z-50"
              >
                {/* Profile header */}
                <div className="p-4 bg-gradient-to-br from-rose-500/10 via-pink-500/5 to-fuchsia-500/10 dark:from-pink-500/10 dark:via-fuchsia-500/5 dark:to-rose-500/10 border-b border-border">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-pink-500 dark:from-pink-500 dark:to-fuchsia-500 flex items-center justify-center text-white font-bold text-sm shadow-[0_0_14px_rgba(236,72,153,0.4)]">
                      {user?.name ? user.name[0].toUpperCase() : <Cpu className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground truncate">{user?.name || "Operator"}</p>
                      <p className="text-[10px] font-mono text-rose-600 dark:text-pink-400 truncate">{user?.email || ""}</p>
                      {user?.role && (
                        <Badge className="mt-1 text-[9px] bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-400/30 font-mono px-1.5 py-0">
                          {user.role}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {user?.organization && (
                    <p className="text-[10px] font-mono text-muted-foreground mt-2 pl-0.5">
                      📍 {user.organization}
                    </p>
                  )}
                </div>

                {/* Menu items */}
                <div className="p-2">
                  <button
                    onClick={() => { setUserMenuOpen(false); logout() }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left text-xs font-semibold"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out of Command Center
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
