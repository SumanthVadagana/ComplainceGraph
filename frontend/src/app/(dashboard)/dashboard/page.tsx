"use client"

import { useState, useEffect, useCallback } from "react"
import { motion, type Variants } from "framer-motion"
import Link from "next/link"
import {
  TrendingUp,
  AlertTriangle,
  Network,
  Search,
  UploadCloud,
  Zap,
  Radio,
  ArrowUpRight,
  ShieldCheck,
  BarChart3,
  FileText,
  Cpu,
  GitBranch,
  RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/context/auth-context"
import { getGraphStatsApi, GraphStatsResponse } from "@/lib/api-client"

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
}
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: "easeOut" } },
}

const frameworks = [
  { name: "GDPR", pct: 100, color: "bg-rose-500 dark:bg-pink-400", glow: "shadow-[0_0_8px_rgba(236,72,153,0.5)]" },
  { name: "SOC2 Type II", pct: 96, color: "bg-emerald-500", glow: "shadow-[0_0_8px_rgba(16,185,129,0.5)]" },
  { name: "ISO 27001", pct: 94, color: "bg-fuchsia-500", glow: "" },
  { name: "HIPAA Security", pct: 88, color: "bg-amber-500", glow: "" },
  { name: "PCI DSS", pct: 79, color: "bg-orange-500", glow: "" },
]

const recentActivity = [
  { text: "GDPR Article 5 audit completed", time: "2m ago", status: "success" },
  { text: "SOC2 CC6.1 gap flagged for review", time: "14m ago", status: "warning" },
  { text: "ISO 27001 policy document indexed", time: "1h ago", status: "info" },
  { text: "HIPAA HITECH encryption review", time: "3h ago", status: "info" },
]

// Animated counter that rolls up to its value
function AnimatedStat({ value, suffix = "" }: { value: string | number; suffix?: string }) {
  const isString = typeof value === "string"
  const numericValue = isString ? 0 : (value as number)
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    if (isString) return
    if (numericValue === 0) {
      setDisplay(0)
      return
    }
    let cur = 0
    const step = Math.max(1, Math.ceil(numericValue / 40))
    const id = setInterval(() => {
      cur += step
      if (cur >= numericValue) {
        setDisplay(numericValue)
        clearInterval(id)
      } else {
        setDisplay(cur)
      }
    }, 20)
    return () => clearInterval(id)
  }, [numericValue, isString])

  if (isString) return <>{value}{suffix}</>
  return <>{display.toLocaleString()}{suffix}</>
}

export default function DashboardPage() {
  const { user, token } = useAuth()
  const [quickQuery, setQuickQuery] = useState("")
  const [stats, setStats] = useState<GraphStatsResponse | null>(null)
  const [loadingStats, setLoadingStats] = useState(true)

  const fetchStats = useCallback(async () => {
    setLoadingStats(true)
    try {
      const data = await getGraphStatsApi(token)
      setStats(data)
    } catch {
      // silently fallback — graph stats are additive
    } finally {
      setLoadingStats(false)
    }
  }, [token])

  useEffect(() => { fetchStats() }, [fetchStats])

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return "Good morning"
    if (h < 17) return "Good afternoon"
    return "Good evening"
  }

  // Build live KPI cards — prefer live stats, fallback to zero
  const kpiCards = [
    {
      label: "Compliance Score",
      value: "96.4%",
      delta: "+2.1% this week",
      icon: ShieldCheck,
      accent: "text-rose-600 dark:text-pink-400",
      bg: "bg-rose-500/10 dark:bg-pink-500/10",
      border: "border-rose-500/20 dark:border-pink-500/20",
      liveValue: null as string | number | null,
    },
    {
      label: "Graph Entities",
      value: "0",
      delta: "nodes in Neo4j",
      icon: Network,
      accent: "text-fuchsia-600 dark:text-fuchsia-400",
      bg: "bg-fuchsia-500/10",
      border: "border-fuchsia-500/20",
      liveValue: stats?.total_entities ?? null,
    },
    {
      label: "Relationships",
      value: "0",
      delta: "edges traversable",
      icon: GitBranch,
      accent: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/20",
      liveValue: stats?.total_relationships ?? null,
    },
    {
      label: "Documents",
      value: "0",
      delta: "ingested & processed",
      icon: FileText,
      accent: "text-sky-600 dark:text-sky-400",
      bg: "bg-sky-500/10",
      border: "border-sky-500/20",
      liveValue: stats?.total_documents ?? null,
    },
    {
      label: "Vector Points",
      value: "0",
      delta: "in Qdrant index",
      icon: Cpu,
      accent: "text-violet-600 dark:text-violet-400",
      bg: "bg-violet-500/10",
      border: "border-violet-500/20",
      liveValue: stats?.total_vector_points ?? null,
    },
    {
      label: "Chunks Indexed",
      value: "0",
      delta: "text segments stored",
      icon: BarChart3,
      accent: "text-amber-600 dark:text-amber-400",
      bg: "bg-amber-500/10",
      border: "border-amber-500/20",
      liveValue: stats?.total_chunks ?? null,
    },
  ]

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6 max-w-7xl"
    >
      {/* ── Welcome Banner ─────────────────────────────────────────────────── */}
      <motion.div variants={itemVariants} className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
              <Radio className="h-3 w-3 animate-pulse" /> Live Telemetry
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 dark:bg-pink-500/10 border border-rose-500/30 dark:border-pink-500/30 text-[10px] font-mono font-bold text-rose-600 dark:text-pink-400 uppercase tracking-widest">
              <Zap className="h-3 w-3" /> GraphRAG Active
            </span>
            {stats && (
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest border ${
                stats.neo4j_connected
                  ? "bg-fuchsia-500/10 border-fuchsia-500/30 text-fuchsia-600 dark:text-fuchsia-400"
                  : "bg-zinc-500/10 border-zinc-500/30 text-muted-foreground"
              }`}>
                {stats.neo4j_connected ? "Neo4j: Online" : "Neo4j: Offline"}
              </span>
            )}
          </div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">
            {greeting()},{" "}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-400 dark:via-fuchsia-300 dark:to-rose-400">
              {user?.name?.split(" ")[0] || "Operator"}
            </span>
          </h1>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            {user?.organization ? `${user.organization} · ` : ""}Compliance mesh synchronized · {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button
            onClick={fetchStats}
            variant="outline"
            size="sm"
            className="h-9 border-border bg-card hover:bg-accent text-foreground text-xs rounded-xl flex items-center gap-2"
            disabled={loadingStats}
          >
            <RefreshCw className={`h-3.5 w-3.5 text-muted-foreground ${loadingStats ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link href="/upload">
            <Button variant="outline" className="h-9 border-border bg-card hover:bg-accent text-foreground text-xs rounded-xl flex items-center gap-2 font-medium">
              <UploadCloud className="h-3.5 w-3.5 text-rose-600 dark:text-pink-400" /> Ingest PDF
            </Button>
          </Link>
          <Link href="/ask">
            <Button className="h-9 px-4 bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-600 hover:opacity-90 text-white font-bold rounded-xl text-xs shadow-[0_0_20px_rgba(236,72,153,0.35)] flex items-center gap-2">
              <Search className="h-3.5 w-3.5" /> Ask GraphRAG
            </Button>
          </Link>
        </div>
      </motion.div>

      {/* ── KPI Stat Cards Row ───────────────────────────────────────────────── */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((stat) => {
          const Icon = stat.icon
          const displayValue = stat.liveValue !== null ? stat.liveValue : stat.value
          const isLoading = loadingStats && stat.liveValue === null && stat.label !== "Compliance Score"
          return (
            <motion.div 
              key={stat.label}
              whileHover={{ y: -4, scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 400, damping: 25 }}
            >
              <Card className={`p-4 rounded-2xl border ${stat.border} bg-white dark:bg-zinc-950/80 backdrop-blur-sm shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] dark:hover:shadow-[0_8px_30px_rgb(255,255,255,0.04)] transition-all duration-300 h-full`}>
                <div className={`w-7 h-7 rounded-xl ${stat.bg} flex items-center justify-center mb-3 transition-transform duration-300 group-hover:scale-110`}>
                  <Icon className={`h-3.5 w-3.5 ${stat.accent}`} />
                </div>
                <p className="text-[9px] font-mono font-bold uppercase tracking-widest text-muted-foreground leading-tight">{stat.label}</p>
                <p className={`text-xl font-black mt-1 ${stat.accent} ${isLoading ? "opacity-40" : ""}`}>
                  {isLoading ? "—" : <AnimatedStat value={displayValue ?? 0} />}
                </p>
                <p className="text-[9px] font-mono text-muted-foreground mt-0.5">{stat.delta}</p>
              </Card>
            </motion.div>
          )
        })}
      </motion.div>

      {/* ── Main Bento Grid ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Framework Coverage — 2 cols */}
        <motion.div variants={itemVariants} className="lg:col-span-2">
          <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80 h-full">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-sm font-bold text-foreground">Regulatory Framework Coverage</h2>
                <p className="text-[10px] font-mono text-muted-foreground mt-0.5">Hybrid Cypher + Vector RAG traversal scores</p>
              </div>
              <Link href="/graph">
                <Button variant="ghost" size="sm" className="text-xs text-rose-600 dark:text-pink-400 hover:text-rose-700 dark:hover:text-pink-300 flex items-center gap-1 h-7">
                  Explore <ArrowUpRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
            <div className="space-y-4">
              {frameworks.map((fw) => (
                <div key={fw.name}>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium text-foreground">{fw.name}</span>
                    <span className="font-bold font-mono text-foreground">{fw.pct}%</span>
                  </div>
                  <div className="h-2 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${fw.pct}%` }}
                      transition={{ duration: 0.8, ease: "easeOut", delay: 0.3 }}
                      className={`h-full rounded-full ${fw.color} ${fw.glow}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Live entity breakdown mini-section */}
            {stats && Object.keys(stats.entities_by_category).length > 0 && (
              <div className="mt-5 pt-4 border-t border-border">
                <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground mb-3">Live Entity Breakdown</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(stats.entities_by_category)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 6)
                    .map(([cat, count]) => (
                      <span key={cat} className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-border text-muted-foreground hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors cursor-pointer">
                        {cat} <strong className="text-foreground">{count}</strong>
                      </span>
                    ))}
                </div>
              </div>
            )}
          </Card>
        </motion.div>

        {/* Risk Radar — 1 col */}
        <motion.div variants={itemVariants}>
          <Card className="p-6 rounded-2xl border border-amber-500/20 bg-white dark:bg-zinc-950/80 h-full">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-sm font-bold text-foreground">Risk Spectrum</h2>
              <AlertTriangle className="h-4 w-4 text-amber-500 animate-pulse" />
            </div>
            <div className="space-y-3">
              {[
                { label: "Critical", count: 0, color: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30" },
                { label: "High", count: 0, color: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30" },
                { label: "Medium", count: 2, color: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30" },
                { label: "Low", count: 1, color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30" },
              ].map((r) => (
                <div key={r.label} className={`flex items-center justify-between p-3 rounded-xl border text-xs font-mono ${r.color}`}>
                  <span className="font-semibold">{r.label}</span>
                  <Badge className={`${r.color} text-[10px] border-0 px-2`}>{r.count}</Badge>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-border text-[10px] font-mono text-muted-foreground space-y-1.5">
              <div className="flex justify-between">
                <span>Relationships</span>
                <span className="font-bold text-foreground">{stats?.total_relationships.toLocaleString() ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span>Qdrant points</span>
                <span className="font-bold text-foreground">{stats?.total_vector_points.toLocaleString() ?? "—"}</span>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Quick GraphRAG Launcher — 2 cols */}
        <motion.div variants={itemVariants} className="lg:col-span-2">
          <Card className="p-6 rounded-2xl border border-rose-500/20 dark:border-pink-500/20 bg-white dark:bg-zinc-950/80">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-bold text-foreground">Instant GraphRAG Query</h2>
                <p className="text-[10px] font-mono text-muted-foreground mt-0.5">Hybrid Vector + Cypher multi-hop reasoning</p>
              </div>
              <Badge className="bg-rose-500/15 dark:bg-pink-500/20 text-rose-700 dark:text-pink-300 border-rose-400/30 dark:border-pink-400/30 text-[10px] font-mono">
                GPT-4o + Neo4j
              </Badge>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (quickQuery) window.location.href = `/ask?q=${encodeURIComponent(quickQuery)}`
              }}
              className="flex gap-2"
            >
              <Input
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="e.g. GDPR Article 5 customer log retention requirements..."
                className="h-10 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl text-xs flex-1"
              />
              <Link href={quickQuery ? `/ask?q=${encodeURIComponent(quickQuery)}` : "/ask"}>
                <Button className="h-10 px-5 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 text-white font-bold rounded-xl text-xs">
                  Ask
                </Button>
              </Link>
            </form>
            <div className="flex flex-wrap gap-2 mt-3">
              {["GDPR retention periods", "SOC2 MFA controls", "ISO 27001 encryption", "HIPAA PHI rules"].map((q) => (
                <button
                  key={q}
                  onClick={() => setQuickQuery(q)}
                  className="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-border text-muted-foreground hover:text-foreground hover:border-rose-400/40 dark:hover:border-pink-400/40 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </Card>
        </motion.div>

        {/* Recent Activity — 1 col */}
        <motion.div variants={itemVariants}>
          <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80 h-full">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-foreground">Recent Activity</h2>
              <TrendingUp className="h-4 w-4 text-rose-600 dark:text-pink-400" />
            </div>
            <div className="space-y-3">
              {recentActivity.map((a, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${
                    a.status === "success" ? "bg-emerald-500" :
                    a.status === "warning" ? "bg-amber-500" : "bg-rose-500 dark:bg-pink-400"
                  }`} />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-foreground leading-snug">{a.text}</p>
                    <p className="text-[10px] font-mono text-muted-foreground">{a.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>

        {/* Ingestion Pipeline Summary — full width */}
        <motion.div variants={itemVariants} className="lg:col-span-3">
          <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-sm font-bold text-foreground">Regulatory Ingestion Pipeline</h2>
                <p className="text-[10px] font-mono text-muted-foreground mt-0.5">
                  OCR → Entity Extraction → Vector Embedding → Neo4j Graph Commit
                </p>
              </div>
              <Link href="/upload">
                <Button variant="outline" className="h-8 text-xs rounded-xl flex items-center gap-2 border-border bg-card font-medium">
                  <UploadCloud className="h-3.5 w-3.5 text-rose-600 dark:text-pink-400" /> Ingest New
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { step: "01", title: "OCR & Chunking", tech: "PyMuPDF + Whisper", status: "Active", color: "rose", liveCount: stats?.total_chunks },
                { step: "02", title: "Entity Extraction", tech: "GPT-4o-mini NLP", status: "Active", color: "fuchsia", liveCount: stats?.total_entities },
                { step: "03", title: "Vector Embedding", tech: "text-embedding-3-small", status: "Active", color: "emerald", liveCount: stats?.total_vector_points },
                { step: "04", title: "Graph Commit", tech: "Neo4j Cypher Triples", status: stats?.neo4j_connected ? "Connected" : "Offline", color: "amber", liveCount: stats?.total_relationships },
              ].map((s) => (
                <div key={s.step} className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`text-[9px] font-mono font-bold text-${s.color}-600 dark:text-${s.color}-400`}>STEP {s.step}</span>
                    <span className={`w-1.5 h-1.5 rounded-full ${
                      s.status === "Offline" ? "bg-zinc-400" : "bg-emerald-500 animate-pulse"
                    }`} />
                  </div>
                  <p className="text-xs font-bold text-foreground">{s.title}</p>
                  <p className="text-[10px] font-mono text-muted-foreground">{s.tech}</p>
                  {s.liveCount !== undefined && s.liveCount > 0 && (
                    <p className="text-[10px] font-mono font-bold text-foreground">{s.liveCount.toLocaleString()} items</p>
                  )}
                  <Badge className={`text-[9px] ${
                    s.status === "Offline"
                      ? "bg-zinc-500/10 text-muted-foreground border-zinc-500/20"
                      : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                  }`}>
                    {s.status}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  )
}
