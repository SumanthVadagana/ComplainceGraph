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
  Settings,
  Terminal,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Database,
  Zap,
} from "lucide-react"
import { useAuth } from "@/context/auth-context"

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  badgeVariant?: "pink" | "emerald" | "amber"
  description: string
}

const navItems: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    description: "Live telemetry & KPI radar",
  },
  {
    label: "Ask GraphRAG",
    href: "/ask",
    icon: MessageSquare,
    badge: "AI",
    badgeVariant: "pink",
    description: "Hybrid Cypher + Vector QA",
  },
  {
    label: "Upload & Process",
    href: "/upload",
    icon: UploadCloud,
    description: "Multi-modal document pipeline",
  },
  {
    label: "Knowledge Graph",
    href: "/graph",
    icon: Network,
    badge: "Neo4j",
    badgeVariant: "emerald",
    description: "Entity & relationship explorer",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Workspace & API configuration",
  },
]

interface ServiceStatus {
  fastapi: boolean
  neo4j: boolean | null
  qdrant: boolean | null
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const pathname = usePathname()
  const { user } = useAuth()
  const [status, setStatus] = useState<ServiceStatus>({ fastapi: false, neo4j: null, qdrant: null })

  // Poll health every 15 seconds
  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("http://localhost:8000/api/v1/health", {
          signal: AbortSignal.timeout(3000),
        })
        if (res.ok) {
          setStatus(prev => ({ ...prev, fastapi: true }))
          // Fetch graph stats to check Neo4j/Qdrant
          try {
            const stats = await fetch("http://localhost:8000/api/v1/graph/stats", {
              signal: AbortSignal.timeout(3000),
            })
            if (stats.ok) {
              const data = await stats.json()
              setStatus({ fastapi: true, neo4j: data.neo4j_connected, qdrant: data.qdrant_connected })
            }
          } catch { /* graph stats not critical */ }
        } else {
          setStatus({ fastapi: false, neo4j: null, qdrant: null })
        }
      } catch {
        setStatus({ fastapi: false, neo4j: null, qdrant: null })
      }
    }
    check()
    const interval = setInterval(check, 15000)
    return () => clearInterval(interval)
  }, [])

  const services = [
    { label: "FastAPI", up: status.fastapi, icon: Zap },
    { label: "Neo4j", up: status.neo4j, icon: Database },
    { label: "Qdrant", up: status.qdrant, icon: Cpu },
  ]

  return (
    <motion.aside
      animate={{ width: collapsed ? 68 : 252 }}
      transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
      className="relative flex flex-col h-screen bg-white/96 dark:bg-zinc-950/96 backdrop-blur-2xl border-r border-border z-40 shrink-0 overflow-hidden select-none"
      style={{ willChange: "width" }}
    >
      {/* ── Brand Header ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-3 px-3.5 py-4 border-b border-border overflow-hidden">
        <Link href="/dashboard" className="shrink-0" tabIndex={-1}>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-400 dark:to-rose-500 flex items-center justify-center shadow-[0_0_20px_rgba(236,72,153,0.45)] shrink-0">
            <Terminal className="h-4 w-4 text-white" />
          </div>
        </Link>
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.18 }}
              className="overflow-hidden"
            >
              <p className="text-[13px] font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-400 dark:via-fuchsia-300 dark:to-rose-400 whitespace-nowrap leading-tight">
                ComplianceRAG
              </p>
              <p className="text-[9px] font-mono text-muted-foreground tracking-[0.15em] uppercase whitespace-nowrap mt-px">
                GraphRAG · Neo4j · GPT-4o
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Navigation ───────────────────────────────────────────────────── */}
      <nav className="flex-1 overflow-y-auto custom-scrollbar px-2 py-3 space-y-0.5">
        {navItems.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon

          return (
            <Link key={item.href} href={item.href} className="block">
              <motion.div
                whileHover={{ x: collapsed ? 0 : 2 }}
                transition={{ duration: 0.12 }}
                className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-150 ${
                  isActive
                    ? "bg-rose-500/10 dark:bg-pink-500/12 border border-rose-500/25 dark:border-pink-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
                    : "hover:bg-zinc-100/80 dark:hover:bg-zinc-900/80 border border-transparent"
                }`}
              >
                {/* Active indicator */}
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-bar"
                    className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full bg-gradient-to-b from-rose-500 to-pink-600 dark:from-pink-400 dark:to-fuchsia-400"
                  />
                )}

                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors duration-150 ${
                    isActive
                      ? "text-rose-600 dark:text-pink-400"
                      : "text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-600 dark:group-hover:text-zinc-300"
                  }`}
                />

                <AnimatePresence mode="wait">
                  {!collapsed && (
                    <motion.div
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -6 }}
                      transition={{ duration: 0.14 }}
                      className="flex-1 min-w-0 overflow-hidden"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[13px] font-semibold whitespace-nowrap truncate leading-none ${
                            isActive
                              ? "text-rose-700 dark:text-pink-300"
                              : "text-zinc-700 dark:text-zinc-300 group-hover:text-zinc-900 dark:group-hover:text-white"
                          }`}
                        >
                          {item.label}
                        </span>
                        {item.badge && (
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold tracking-wide flex-shrink-0 ${
                              item.badgeVariant === "emerald"
                                ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25"
                                : item.badgeVariant === "amber"
                                ? "bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25"
                                : "bg-rose-500/12 dark:bg-pink-500/15 text-rose-700 dark:text-pink-300 border border-rose-400/25 dark:border-pink-400/25"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] font-mono text-muted-foreground whitespace-nowrap truncate mt-0.5 leading-tight">
                        {item.description}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Tooltip for collapsed state */}
                {collapsed && (
                  <div className="absolute left-full ml-3 px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-800 text-white text-[11px] font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-150 z-50 shadow-xl border border-white/10">
                    {item.label}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-1.5 h-1.5 bg-zinc-900 dark:bg-zinc-800 rotate-45 border-l border-b border-white/10" />
                  </div>
                )}
              </motion.div>
            </Link>
          )
        })}
      </nav>

      {/* ── Live System Status ────────────────────────────────────────────── */}
      <AnimatePresence>
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mx-2.5 mb-2.5 overflow-hidden"
          >
            <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-border">
              <p className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-muted-foreground mb-2.5">
                Service Status
              </p>
              <div className="space-y-1.5">
                {services.map(({ label, up }) => (
                  <div key={label} className="flex items-center justify-between text-[10px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          up === true
                            ? "bg-emerald-500 shadow-[0_0_5px_#10b981] animate-pulse"
                            : up === false
                            ? "bg-rose-500"
                            : "bg-zinc-400"
                        }`}
                      />
                      <span className="text-muted-foreground">{label}</span>
                    </div>
                    <span
                      className={`font-bold ${
                        up === true
                          ? "text-emerald-600 dark:text-emerald-400"
                          : up === false
                          ? "text-rose-500 dark:text-rose-400"
                          : "text-zinc-400"
                      }`}
                    >
                      {up === true ? "ONLINE" : up === false ? "OFFLINE" : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── User Profile ─────────────────────────────────────────────────── */}
      <div className="p-2.5 border-t border-border">
        <div
          className={`flex items-center gap-2.5 p-2 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-600 to-pink-500 dark:from-pink-500 dark:to-fuchsia-500 flex items-center justify-center text-white text-[13px] font-bold shrink-0 shadow-[0_0_12px_rgba(236,72,153,0.35)]">
            {user?.name ? user.name[0].toUpperCase() : <Cpu className="h-3.5 w-3.5" />}
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                className="min-w-0 overflow-hidden flex-1"
              >
                <p className="text-[12px] font-bold text-foreground truncate leading-tight">
                  {user?.name || "Operator"}
                </p>
                <p className="text-[10px] font-mono text-rose-600 dark:text-pink-400 truncate leading-tight">
                  {user?.role || "Compliance Analyst"}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Collapse Toggle ───────────────────────────────────────────────── */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-white dark:bg-zinc-900 border border-border shadow-md flex items-center justify-center hover:border-rose-500/50 dark:hover:border-pink-500/50 hover:shadow-[0_0_10px_rgba(236,72,153,0.2)] transition-all z-50"
      >
        {collapsed ? (
          <ChevronRight className="h-3 w-3 text-rose-600 dark:text-pink-400" />
        ) : (
          <ChevronLeft className="h-3 w-3 text-rose-600 dark:text-pink-400" />
        )}
      </button>
    </motion.aside>
  )
}
