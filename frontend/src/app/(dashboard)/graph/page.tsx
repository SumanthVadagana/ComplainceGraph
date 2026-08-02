"use client"

import { useState, useEffect, useCallback } from "react"
import { motion } from "framer-motion"
import {
  Network,
  Search,
  Layers,
  Filter,
  RefreshCw,
  Database,
  Cpu,
  GitBranch,
  FileText,
  Activity,
  AlertCircle,
  Info,
  UploadCloud,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { getGraphStatsApi, GraphStatsResponse } from "@/lib/api-client"
import { useAuth } from "@/context/auth-context"

// ─── Colour maps ──────────────────────────────────────────────────────────────
const categoryColors: Record<string, string> = {
  Regulation: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-400/30",
  Policy: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-400 border-fuchsia-400/30",
  Control: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-400/30",
  Asset: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-400/30",
  Requirement: "bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-400/30",
  Process: "bg-violet-500/15 text-violet-700 dark:text-violet-400 border-violet-400/30",
  Organization: "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-400/30",
  Risk: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-400/30",
  Role: "bg-teal-500/15 text-teal-700 dark:text-teal-400 border-teal-400/30",
}

const relColors: Record<string, string> = {
  GOVERNED_BY: "text-rose-600 dark:text-pink-400",
  REQUIRES: "text-fuchsia-600 dark:text-fuchsia-400",
  IMPLEMENTS: "text-emerald-600 dark:text-emerald-400",
  AUDITS: "text-sky-600 dark:text-sky-400",
  APPLIES_TO: "text-violet-600 dark:text-violet-400",
  CONTAINS: "text-amber-600 dark:text-amber-400",
  VIOLATES: "text-red-600 dark:text-red-400",
}

function barWidth(val: number, max: number) {
  if (!max || !val) return "0%"
  return `${Math.min((val / max) * 100, 100)}%`
}

// ─── Animated counter ─────────────────────────────────────────────────────────
function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    if (value === 0) { setDisplay(0); return }
    let start = 0
    const step = Math.ceil(value / 40)
    const interval = setInterval(() => {
      start += step
      if (start >= value) { setDisplay(value); clearInterval(interval) }
      else setDisplay(start)
    }, 20)
    return () => clearInterval(interval)
  }, [value])
  return <>{display.toLocaleString()}</>
}

export default function KnowledgeGraphPage() {
  const { token } = useAuth()
  const [stats, setStats] = useState<GraphStatsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [activeCategory, setActiveCategory] = useState<string | null>(null)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await getGraphStatsApi(token)
      setStats(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load graph stats")
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => { fetchStats() }, [fetchStats])

  // Derived display data
  const entityEntries = stats
    ? Object.entries(stats.entities_by_category).sort((a, b) => b[1] - a[1])
    : []
  const relEntries = stats
    ? Object.entries(stats.relationships_by_type).sort((a, b) => b[1] - a[1])
    : []
  const maxEntityCount = entityEntries[0]?.[1] ?? 1
  const maxRelCount = relEntries[0]?.[1] ?? 1

  // Filter entity entries by search + category
  const filteredEntities = entityEntries.filter(([cat]) => {
    const matchSearch = cat.toLowerCase().includes(search.toLowerCase())
    const matchCat = selectedCategory === "All" || cat === selectedCategory
    return matchSearch && matchCat
  })

  const categories = ["All", ...Array.from(new Set(entityEntries.map(([cat]) => cat)))]

  // Top KPI cards
  const kpis = stats
    ? [
        { label: "Documents", value: stats.total_documents, icon: FileText, color: "text-rose-600 dark:text-pink-400", bg: "bg-rose-500/10 dark:bg-pink-500/10", border: "border-rose-500/20 dark:border-pink-500/20" },
        { label: "Chunks", value: stats.total_chunks, icon: Layers, color: "text-fuchsia-600 dark:text-fuchsia-400", bg: "bg-fuchsia-500/10", border: "border-fuchsia-500/20" },
        { label: "Entities", value: stats.total_entities, icon: Network, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/20" },
        { label: "Relationships", value: stats.total_relationships, icon: GitBranch, color: "text-sky-600 dark:text-sky-400", bg: "bg-sky-500/10", border: "border-sky-500/20" },
        { label: "Vector Points", value: stats.total_vector_points, icon: Cpu, color: "text-violet-600 dark:text-violet-400", bg: "bg-violet-500/10", border: "border-violet-500/20" },
      ]
    : []

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 max-w-7xl"
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">Knowledge Graph Matrix</h1>
          <p className="text-xs font-mono text-muted-foreground mt-1">
            {stats
              ? `${stats.total_entities.toLocaleString()} entities · ${stats.total_relationships.toLocaleString()} relationships mapped in Neo4j`
              : "Loading graph topology from Neo4j…"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            className={`text-[10px] font-mono px-3 py-1.5 ${
              stats?.neo4j_connected
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-400/30"
                : "bg-zinc-500/15 text-muted-foreground border-border"
            }`}
          >
            {stats?.neo4j_connected ? "Neo4j: Connected" : "Neo4j: Offline"}
          </Badge>
          <Badge
            className={`text-[10px] font-mono px-3 py-1.5 ${
              stats?.qdrant_connected
                ? "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-400 border-fuchsia-400/30"
                : "bg-zinc-500/15 text-muted-foreground border-border"
            }`}
          >
            {stats?.qdrant_connected ? "Qdrant: Connected" : "Qdrant: Offline"}
          </Badge>
          <Button
            onClick={fetchStats}
            variant="outline"
            size="sm"
            className="h-8 rounded-xl border-border text-xs flex items-center gap-1.5"
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* ── Error Banner ────────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-400 font-mono">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ── KPI Cards ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} className="p-4 rounded-2xl border border-border bg-white dark:bg-zinc-950/80 animate-pulse">
                <div className="h-8 w-8 rounded-xl bg-zinc-200 dark:bg-zinc-800 mb-3" />
                <div className="h-3 w-16 rounded bg-zinc-200 dark:bg-zinc-800 mb-2" />
                <div className="h-6 w-12 rounded bg-zinc-200 dark:bg-zinc-800" />
              </Card>
            ))
          : kpis.map(({ label, value, icon: Icon, color, bg, border }) => (
              <motion.div key={label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                <Card className={`p-4 rounded-2xl border ${border} bg-white dark:bg-zinc-950/80 hover:shadow-md transition-shadow`}>
                  <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                    <Icon className={`h-4 w-4 ${color}`} />
                  </div>
                  <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
                  <p className={`text-xl font-black mt-1 ${color}`}>
                    <AnimatedNumber value={value} />
                  </p>
                </Card>
              </motion.div>
            ))}
      </div>

      {/* ── Main Grid ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Entity breakdown ─── 8 cols */}
        <div className="lg:col-span-8 space-y-5">

          {/* Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search entity categories…"
                className="pl-9 h-9 bg-white dark:bg-zinc-950 border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl text-xs"
              />
            </div>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-zinc-950 border border-border flex-wrap">
              <Filter className="h-3.5 w-3.5 text-muted-foreground ml-2 mr-1" />
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    selectedCategory === cat
                      ? "bg-rose-500/15 dark:bg-pink-500/15 text-rose-700 dark:text-pink-300 border border-rose-400/30 dark:border-pink-400/30"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Entity Category Cards */}
          <Card className="rounded-2xl border border-border bg-white dark:bg-zinc-950/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-zinc-50 dark:bg-zinc-900/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Network className="h-4 w-4 text-rose-600 dark:text-pink-400" />
                <span className="text-xs font-bold text-foreground">Entities by Category</span>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">{entityEntries.length} types</span>
            </div>
            <div className="p-5">
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
                  ))}
                </div>
              ) : filteredEntities.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
                  {entityEntries.length === 0 ? (
                    <>
                      <div className="w-14 h-14 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-border flex items-center justify-center">
                        <UploadCloud className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold text-muted-foreground">No entities in the graph yet</p>
                        <p className="text-[10px] font-mono text-muted-foreground/70 mt-1.5 max-w-xs leading-relaxed">
                          Upload and process documents first — entities are automatically extracted by GPT-4o-mini and stored in Neo4j
                        </p>
                        <Link href="/upload">
                          <Button size="sm" className="mt-4 h-8 px-4 text-[11px] rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 text-white font-bold">
                            <UploadCloud className="h-3 w-3 mr-1.5" /> Upload Documents
                          </Button>
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <Network className="h-8 w-8 text-muted-foreground" />
                      <p className="text-[12px] font-mono text-muted-foreground">No categories match your filter</p>
                    </>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredEntities.map(([category, count], idx) => {
                    const colorClass = categoryColors[category] ?? "bg-zinc-500/15 text-zinc-700 dark:text-zinc-400 border-zinc-400/30"
                    const isActive = activeCategory === category
                    return (
                      <motion.div
                        key={category}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        whileHover={{ y: -2 }}
                      >
                        <Card
                          onClick={() => setActiveCategory(isActive ? null : category)}
                          className={`p-4 rounded-2xl cursor-pointer transition-all border ${
                            isActive
                              ? "border-rose-500 dark:border-pink-400 bg-rose-500/5 dark:bg-pink-500/5 shadow-[0_0_16px_rgba(236,72,153,0.12)]"
                              : "border-border bg-white dark:bg-zinc-950/80 hover:border-rose-300 dark:hover:border-pink-500/30 hover:shadow-md"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <Badge variant="outline" className={`text-[9px] ${colorClass}`}>
                              {category}
                            </Badge>
                            <span className="text-[10px] font-mono text-muted-foreground">{count.toLocaleString()} nodes</span>
                          </div>
                          <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: barWidth(count, maxEntityCount) }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500"
                            />
                          </div>
                        </Card>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>

          {/* Relationship Breakdown */}
          <Card className="rounded-2xl border border-border bg-white dark:bg-zinc-950/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-zinc-50 dark:bg-zinc-900/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" />
                <span className="text-xs font-bold text-foreground">Relationships by Type</span>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">{relEntries.length} types</span>
            </div>
            <div className="p-5">
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-8 rounded-xl bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
                  ))}
                </div>
              ) : relEntries.length === 0 ? (
                <div className="text-center py-8 text-xs font-mono text-muted-foreground">
                  No relationships found — process documents to extract graph edges
                </div>
              ) : (
                <div className="space-y-2.5">
                  {relEntries.map(([relType, count], idx) => {
                    const colorClass = relColors[relType] ?? "text-muted-foreground"
                    return (
                      <motion.div
                        key={relType}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        className="flex items-center gap-3"
                      >
                        <code className={`text-[10px] font-mono font-bold w-28 shrink-0 ${colorClass}`}>
                          [:{relType}]
                        </code>
                        <div className="flex-1 h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: barWidth(count, maxRelCount) }}
                            transition={{ duration: 0.6, ease: "easeOut", delay: idx * 0.04 }}
                            className="h-full rounded-full bg-gradient-to-r from-fuchsia-500 to-violet-500"
                          />
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground w-12 text-right">
                          {count.toLocaleString()}
                        </span>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Graph Inspector ─── 4 cols */}
        <div className="lg:col-span-4 space-y-4">

          {/* System Status */}
          <Card className="rounded-2xl border border-fuchsia-500/20 bg-white dark:bg-zinc-950/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-zinc-50 dark:bg-zinc-900/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-fuchsia-600 dark:text-fuchsia-400" />
                <span className="text-xs font-bold text-foreground">System Status</span>
              </div>
              <Badge className="bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-400/30 text-[10px] font-mono">
                LIVE
              </Badge>
            </div>
            <div className="p-5 space-y-3">
              {[
                {
                  label: "Neo4j Graph DB",
                  icon: Database,
                  connected: stats?.neo4j_connected,
                  detail: stats?.neo4j_connected
                    ? `${(stats?.total_entities ?? 0) + (stats?.total_relationships ?? 0)} nodes+edges`
                    : "bolt://localhost:7687",
                },
                {
                  label: "Qdrant Vector DB",
                  icon: Cpu,
                  connected: stats?.qdrant_connected,
                  detail: stats?.qdrant_connected
                    ? `${stats?.total_vector_points ?? 0} points indexed`
                    : "localhost:6333",
                },
              ].map(({ label, icon: Icon, connected, detail }) => (
                <div
                  key={label}
                  className={`p-3 rounded-xl border flex items-start gap-3 ${
                    connected
                      ? "bg-emerald-500/5 border-emerald-500/20"
                      : "bg-zinc-50 dark:bg-zinc-900 border-border"
                  }`}
                >
                  <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${connected ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`} />
                  <div>
                    <p className="text-xs font-bold text-foreground">{label}</p>
                    <p className="text-[10px] font-mono text-muted-foreground">{detail}</p>
                  </div>
                  <span
                    className={`ml-auto text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md border ${
                      connected
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                        : "bg-zinc-500/10 text-muted-foreground border-border"
                    }`}
                  >
                    {connected ? "ONLINE" : "OFFLINE"}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Graph Topology Summary */}
          <Card className="rounded-2xl border border-border bg-white dark:bg-zinc-950/90 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-border bg-zinc-50 dark:bg-zinc-900/50">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-rose-600 dark:text-pink-400" />
                <span className="text-xs font-bold text-foreground">Graph Topology</span>
              </div>
            </div>
            <div className="p-5 space-y-3 text-xs font-mono">
              {loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-8 rounded-lg bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
                  ))}
                </div>
              ) : stats ? (
                [
                  { label: "Documents ingested", value: stats.total_documents },
                  { label: "Text chunks indexed", value: stats.total_chunks },
                  { label: "Entity nodes", value: stats.total_entities },
                  { label: "Relationship edges", value: stats.total_relationships },
                  { label: "Vector embeddings", value: stats.total_vector_points },
                ].map(({ label, value }) => (
                  <div key={label} className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-border">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-bold text-foreground">{value.toLocaleString()}</span>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground text-center py-4">No data</p>
              )}
            </div>
          </Card>

          {/* Active Category Inspector */}
          {activeCategory && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              <Card className={`rounded-2xl border overflow-hidden ${categoryColors[activeCategory] ?? "border-border"}`}>
                <div className="px-5 py-3.5 border-b border-current/20 bg-current/5">
                  <p className="text-[9px] font-mono font-bold uppercase tracking-widest opacity-70">Selected Category</p>
                  <p className="text-sm font-bold mt-0.5">{activeCategory}</p>
                </div>
                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-muted-foreground">Total Nodes</span>
                    <span className="font-black text-foreground text-lg">
                      {(stats?.entities_by_category?.[activeCategory] ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-muted-foreground">% of graph</span>
                    <span className="font-bold text-foreground">
                      {stats && stats.total_entities > 0
                        ? `${(((stats?.entities_by_category?.[activeCategory] ?? 0) / stats.total_entities) * 100).toFixed(1)}%`
                        : "—"}
                    </span>
                  </div>
                  <div className="h-1.5 bg-white/30 dark:bg-black/20 rounded-full overflow-hidden mt-2">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: stats && stats.total_entities > 0
                          ? `${(((stats?.entities_by_category?.[activeCategory] ?? 0) / stats.total_entities) * 100)}%`
                          : "0%",
                      }}
                      transition={{ duration: 0.6 }}
                      className="h-full bg-current rounded-full"
                    />
                  </div>
                </div>
              </Card>
            </motion.div>
          )}

          {/* Neo4j tip */}
          {stats && !stats.neo4j_connected && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/25 space-y-1.5">
              <p className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <Info className="h-3 w-3" /> Neo4j Not Connected
              </p>
              <p className="text-[9px] font-mono text-amber-700/80 dark:text-amber-300/80 leading-relaxed">
                Start Neo4j Desktop or AuraDB and set <code>NEO4J_URI</code> in backend <code>.env</code>. Graph stats will appear once connected.
              </p>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
