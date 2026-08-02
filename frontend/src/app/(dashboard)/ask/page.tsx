"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Cpu,
  Network,
  Send,
  Sparkles,
  CornerDownLeft,
  ShieldCheck,
  ShieldAlert,
  FileText,
  ChevronRight,
  AlertCircle,
  Clock,
  X,
  BookOpen,
  Lightbulb,
  RefreshCw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useSearchParams } from "next/navigation"
import { askQuestionApi, QAResponse, Citation, ReasoningPath, GraphNode } from "@/lib/api-client"
import { useAuth } from "@/context/auth-context"

// ── Types ────────────────────────────────────────────────────────────────────
interface ChatMessage {
  id: string
  role: "user" | "assistant"
  text: string
  confidence?: number
  citations?: Citation[]
  reasoningPath?: ReasoningPath[]
  relatedEntities?: GraphNode[]
  firewallPassed?: boolean
  processingTimeSec?: number
  timestamp: string
  isError?: boolean
}

// ── Sample Questions ──────────────────────────────────────────────────────────
const SAMPLE_QUESTIONS = [
  {
    category: "GDPR",
    color: "rose",
    questions: [
      "What are GDPR Article 5 customer log retention periods?",
      "How does GDPR Article 32 define encryption standards for PII?",
      "What constitutes a personal data breach under GDPR Article 33?",
    ],
  },
  {
    category: "SOC2",
    color: "emerald",
    questions: [
      "What does SOC2 CC6.1 require for MFA enforcement on admin accounts?",
      "Explain SOC2 Availability A1.1 monitoring requirements",
      "How does SOC2 address logical access controls in CC6?",
    ],
  },
  {
    category: "HIPAA",
    color: "sky",
    questions: [
      "What are HIPAA data at-rest encryption standards for PHI?",
      "What are HIPAA audit logging requirements under §164.312?",
      "How does HIPAA define minimum necessary PHI access?",
    ],
  },
  {
    category: "ISO 27001",
    color: "violet",
    questions: [
      "What does ISO 27001 Clause A.12.4 require for SIEM logging?",
      "Explain ISO 27001 A.9 access control policy requirements",
      "What are ISO 27001 incident response obligations in A.16?",
    ],
  },
  {
    category: "CCPA",
    color: "orange",
    questions: [
      "What are the requirements for a 'Do Not Sell' link under CCPA?",
      "How many days do we have to respond to a consumer deletion request?",
      "What are the specific penalties for a CCPA data breach violation?",
    ],
  },
  {
    category: "NIST CSF",
    color: "indigo",
    questions: [
      "How does NIST CSF PR.AC-1 define identity management?",
      "What are the continuous monitoring requirements in DE.CM?",
      "Explain the incident response communication plan in RS.CO",
    ],
  },
]

const FRAMEWORKS = ["GDPR", "SOC2", "ISO27001", "HIPAA", "PCI DSS", "CCPA", "NIST CSF"]

const FRAMEWORK_COLORS: Record<string, string> = {
  GDPR: "rose",
  SOC2: "emerald",
  ISO27001: "violet",
  HIPAA: "sky",
  "PCI DSS": "amber",
  "CCPA": "orange",
  "NIST CSF": "indigo",
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function ConfidencePill({ value }: { value: number }) {
  const color = value >= 80 ? "emerald" : value >= 60 ? "amber" : "rose"
  return (
    <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-md border text-${color}-600 dark:text-${color}-400 bg-${color}-500/10 border-${color}-500/25`}>
      {value}% confident
    </span>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function AskPage() {
  const { token } = useAuth()
  const searchParams = useSearchParams()
  const [query, setQuery] = useState("")
  const [selectedFramework, setSelectedFramework] = useState<string | undefined>()
  const [isThinking, setIsThinking] = useState(false)
  const [errorBanner, setErrorBanner] = useState("")
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [showSamples, setShowSamples] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const hasSentInitial = useRef(false)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isThinking])

  // Auto-send if ?q= param is present — wrapped to avoid stale closure
  useEffect(() => {
    const qParam = searchParams.get("q")
    if (qParam && !hasSentInitial.current) {
      hasSentInitial.current = true
      setQuery(qParam)
      // Use timeout so handleSend has stable ref after mount
      setTimeout(() => handleSend(qParam), 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  const handleSend = useCallback(async (textOverride?: string) => {
    const q = (textOverride ?? query).trim()
    if (!q || isThinking) return

    setErrorBanner("")
    setShowSamples(false)
    setQuery("")

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    }
    setMessages((prev) => [...prev, userMsg])
    setIsThinking(true)

    try {
      const response: QAResponse = await askQuestionApi(q, selectedFramework, 5, true, token)
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: response.answer,
        confidence: Math.round(response.confidence_score * 100),
        citations: response.citations,
        reasoningPath: response.reasoning_path,
        relatedEntities: response.related_entities,
        firewallPassed: response.firewall_passed,
        processingTimeSec: response.processing_time_sec,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }
      setMessages((prev) => [...prev, botMsg])
    } catch (err: unknown) {
      const errText = err instanceof Error ? err.message : "Failed to reach QA engine."
      setErrorBanner(errText)
      const errMsg: ChatMessage = {
        id: `a-err-${Date.now()}`,
        role: "assistant",
        text: errText,
        isError: true,
        confidence: 0,
        firewallPassed: false,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      }
      setMessages((prev) => [...prev, errMsg])
    } finally {
      setIsThinking(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [query, isThinking, selectedFramework, token])

  const latestBot = [...messages].reverse().find(
    (m) => m.role === "assistant" && !m.isError && (m.reasoningPath?.length || m.relatedEntities?.length)
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex flex-col gap-5 max-w-7xl min-h-[calc(100vh-112px)] lg:h-[calc(100vh-112px)] h-auto"
    >
      {/* ── Page Header ──────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">
            Ask GraphRAG{" "}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-rose-600 to-fuchsia-600 dark:from-pink-400 dark:to-fuchsia-300">
              Intelligence
            </span>
          </h1>
          <p className="text-[11px] font-mono text-muted-foreground mt-1">
            Hybrid Qdrant vector search + Neo4j Cypher multi-hop traversal · Hallucination Firewall
          </p>
        </div>

        {/* Framework Filter Chips */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {FRAMEWORKS.map((fw) => {
            const c = FRAMEWORK_COLORS[fw]
            const isActive = selectedFramework === fw
            return (
              <button
                key={fw}
                onClick={() => setSelectedFramework(isActive ? undefined : fw)}
                className={`text-[10px] font-mono font-semibold px-2.5 py-1 rounded-lg border transition-all duration-150 ${
                  isActive
                    ? `bg-${c}-500/15 text-${c}-700 dark:text-${c}-300 border-${c}-400/40 shadow-[0_0_8px_rgba(0,0,0,0.05)]`
                    : "bg-zinc-100 dark:bg-zinc-900 border-border text-muted-foreground hover:text-foreground hover:border-zinc-400 dark:hover:border-zinc-600"
                }`}
              >
                {fw}
              </button>
            )
          })}
          {selectedFramework && (
            <button
              onClick={() => setSelectedFramework(undefined)}
              className="text-[10px] font-mono text-muted-foreground px-2 py-1 rounded-lg hover:text-foreground transition-colors flex items-center gap-1"
            >
              <X className="h-2.5 w-2.5" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* ── Error Banner ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="shrink-0"
          >
            <div className="flex items-start gap-4 px-5 py-4 rounded-xl bg-gradient-to-r from-rose-500/10 to-rose-700/5 border border-rose-500/30 text-rose-800 dark:text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.1)] text-xs font-mono">
              <div className="w-8 h-8 rounded-full bg-rose-500/20 flex items-center justify-center shrink-0">
                <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
              </div>
              <div className="flex-1 mt-0.5">
                <p className="font-bold text-sm mb-1">Backend connection failed</p>
                <p className="opacity-90">{errorBanner}</p>
                <div className="mt-2 text-[11px] opacity-70 p-2 bg-rose-950/10 dark:bg-black/20 rounded-md">
                  Make sure the FastAPI server is running on <code>http://localhost:8000</code> or your API endpoint is accessible.
                </div>
              </div>
              <button onClick={() => setErrorBanner("")} className="shrink-0 opacity-60 hover:opacity-100 hover:bg-rose-500/20 p-1.5 rounded-md transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Main Split Canvas ─────────────────────────────────────────────── */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-0">

        {/* Conversation Column ─ 7 cols */}
        <div className="lg:col-span-7 flex flex-col min-h-0">
          <Card className="flex-1 flex flex-col rounded-2xl border border-border bg-white dark:bg-zinc-950/90 overflow-hidden min-h-0">

            {/* Chat top bar */}
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-zinc-50/80 dark:bg-zinc-900/60 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 flex items-center justify-center shadow-[0_0_10px_rgba(236,72,153,0.3)]">
                  <Sparkles className="h-3 w-3 text-white" />
                </div>
                <div>
                  <p className="text-[12px] font-bold text-foreground leading-tight">Compliance QA Session</p>
                  <p className="text-[9px] font-mono text-muted-foreground">
                    {selectedFramework ? `Filtered: ${selectedFramework}` : "All Frameworks"}
                    {messages.filter(m => m.role === "user").length > 0 &&
                      ` · ${messages.filter(m => m.role === "user").length} question${messages.filter(m => m.role === "user").length !== 1 ? "s" : ""}`}
                  </p>
                </div>
              </div>
              {messages.length > 0 && (
                <button
                  onClick={() => { setMessages([]); setShowSamples(true) }}
                  className="text-[10px] font-mono text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors px-2 py-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
                >
                  <RefreshCw className="h-3 w-3" /> Clear
                </button>
              )}
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 min-h-0">

              {/* Empty State */}
              {messages.length === 0 && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="h-full flex flex-col items-center justify-center text-center py-8 gap-6"
                >
                  <div className="relative">
                    <motion.div 
                      animate={{ y: [0, -10, 0] }}
                      transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                      className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500/15 to-fuchsia-500/15 dark:from-pink-500/15 dark:to-fuchsia-500/15 flex items-center justify-center border border-rose-200 dark:border-pink-500/20 shadow-[0_10px_40px_rgba(236,72,153,0.15)]"
                    >
                      <BookOpen className="h-7 w-7 text-rose-500 dark:text-pink-400" />
                    </motion.div>
                    <motion.div 
                      animate={{ scale: [1, 1.2, 1] }} 
                      transition={{ duration: 2, repeat: Infinity }}
                      className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-gradient-to-br from-rose-500 to-pink-600 flex items-center justify-center shadow-[0_0_10px_rgba(236,72,153,0.4)]"
                    >
                      <Sparkles className="h-2.5 w-2.5 text-white" />
                    </motion.div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-foreground">Ask any compliance question</h3>
                    <p className="text-[11px] font-mono text-muted-foreground mt-1.5 max-w-xs mx-auto leading-relaxed">
                      Ask any compliance question across GDPR, SOC2, ISO 27001, HIPAA or your custom ingested policy documents using hybrid AI retrieval
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground">
                    <Lightbulb className="h-3 w-3 text-amber-500" />
                    Try one of the sample questions below
                  </div>
                </motion.div>
              )}

              {/* Messages */}
              {messages.map((m, index) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.02 * index }}
                  className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-[12px] leading-relaxed ${
                      m.role === "user"
                        ? "bg-gradient-to-br from-rose-600 via-pink-600 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-500 text-white shadow-[0_4px_20px_rgba(236,72,153,0.3)]"
                        : m.isError
                        ? "bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300"
                        : "bg-zinc-50 dark:bg-zinc-900/80 border border-border text-foreground"
                    }`}
                  >
                    {m.isError && <AlertCircle className="h-3.5 w-3.5 mb-2 text-rose-500" />}

                    {/* Answer text — formatted */}
                    <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>

                    {/* Citations */}
                    {m.citations && m.citations.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-border/60 space-y-2">
                        <p className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-muted-foreground flex items-center gap-1.5">
                          <FileText className="h-2.5 w-2.5 text-rose-500 dark:text-pink-400" />
                          {m.citations.length} Source{m.citations.length !== 1 ? "s" : ""} Retrieved
                        </p>
                        {m.citations.map((c, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded-xl bg-white dark:bg-zinc-950 border border-border text-[10px] font-mono space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-foreground flex items-center gap-1 truncate">
                                <FileText className="h-2.5 w-2.5 text-muted-foreground shrink-0" />
                                <span className="truncate">{c.filename}</span>
                                {c.page_or_source && (
                                  <span className="text-muted-foreground shrink-0">· {c.page_or_source}</span>
                                )}
                              </span>
                              <span
                                className={`shrink-0 font-bold px-1.5 py-0.5 rounded-md text-[9px] ${
                                  c.relevance_score >= 0.8
                                    ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                                    : c.relevance_score >= 0.6
                                    ? "text-amber-600 dark:text-amber-400 bg-amber-500/10"
                                    : "text-muted-foreground bg-zinc-100 dark:bg-zinc-800"
                                }`}
                              >
                                {(c.relevance_score * 100).toFixed(0)}%
                              </span>
                            </div>
                            {c.snippet && (
                              <p className="text-muted-foreground italic line-clamp-2 leading-relaxed">
                                &ldquo;{c.snippet}&rdquo;
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Metadata row */}
                  <div className="flex items-center gap-2.5 mt-1 px-1 font-mono text-[9px] flex-wrap">
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" /> {m.timestamp}
                    </span>
                    {m.confidence !== undefined && !m.isError && (
                      <ConfidencePill value={m.confidence} />
                    )}
                    {m.firewallPassed !== undefined && !m.isError && (
                      <span
                        className={`inline-flex items-center gap-1 font-bold px-1.5 py-0.5 rounded-md border ${
                          m.firewallPassed
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                            : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
                        }`}
                      >
                        {m.firewallPassed ? (
                          <ShieldCheck className="h-2.5 w-2.5" />
                        ) : (
                          <ShieldAlert className="h-2.5 w-2.5" />
                        )}
                        {m.firewallPassed ? "Firewall Passed" : "Ungrounded Claims"}
                      </span>
                    )}
                    {m.processingTimeSec !== undefined && (
                      <span className="text-muted-foreground">{m.processingTimeSec.toFixed(1)}s</span>
                    )}
                  </div>
                </motion.div>
              ))}

              {/* Thinking indicator */}
              <AnimatePresence>
                {isThinking && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-zinc-50 dark:bg-zinc-900/80 border border-border max-w-xs text-[11px] font-mono text-rose-600 dark:text-pink-400"
                  >
                    <Cpu className="h-3.5 w-3.5 animate-spin" />
                    <span>
                      Hybrid retrieval running
                      <span className="opacity-60"> · Qdrant + Neo4j Cypher</span>
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div ref={bottomRef} />
            </div>

            {/* Sample Questions panel — shown only when chat is empty */}
            <AnimatePresence>
              {showSamples && messages.length === 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="px-4 pb-3 shrink-0 border-t border-border bg-zinc-50/60 dark:bg-zinc-900/40 pt-3"
                >
                  <p className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-muted-foreground mb-2.5 flex items-center gap-1.5">
                    <Lightbulb className="h-2.5 w-2.5 text-amber-500" /> Sample Queries
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_QUESTIONS.flatMap((cat) =>
                      cat.questions.slice(0, 1).map((q) => (
                        <button
                          key={q}
                          onClick={() => handleSend(q)}
                          className="text-[10px] font-mono px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-border text-muted-foreground hover:text-foreground hover:border-rose-300 dark:hover:border-pink-500/40 transition-all text-left hover:shadow-sm"
                        >
                          {q}
                        </button>
                      ))
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Input bar */}
            <div className="px-4 pb-4 pt-3 border-t border-border shrink-0">
              <form
                onSubmit={(e) => { e.preventDefault(); handleSend() }}
                className="flex gap-2"
              >
                <div className="flex-1 relative">
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ask a compliance question, e.g. 'GDPR Article 5 retention periods…'"
                    disabled={isThinking}
                    className="w-full h-10 px-3.5 bg-zinc-50 dark:bg-zinc-900 border border-border rounded-xl text-[12px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-rose-500 dark:focus:ring-pink-500 focus:ring-offset-2 focus:ring-offset-background transition-all disabled:opacity-50"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isThinking || !query.trim()}
                  className="h-10 px-4 bg-gradient-to-br from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 text-white rounded-xl shrink-0 shadow-[0_0_16px_rgba(236,72,153,0.3)] hover:shadow-[0_0_24px_rgba(236,72,153,0.45)] flex items-center gap-1.5 text-[12px] font-bold disabled:opacity-50 transition-all"
                >
                  {isThinking ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Ask
                </Button>
              </form>
              <p className="text-[9px] font-mono text-muted-foreground mt-2 flex items-center gap-1">
                <CornerDownLeft className="h-2.5 w-2.5" />
                Press Enter · Evidence grounded · Hallucination verified
                {selectedFramework && <span className="ml-1 text-rose-500 dark:text-pink-400">· {selectedFramework} filter active</span>}
              </p>
            </div>
          </Card>
        </div>

        {/* Graph Topology Panel ─ 5 cols */}
        <div className="lg:col-span-5 flex flex-col min-h-0 gap-4">

          {/* Reasoning Paths + Entities */}
          <Card className="flex-1 flex flex-col rounded-2xl border border-fuchsia-500/20 dark:border-fuchsia-500/15 bg-white dark:bg-zinc-950/90 overflow-hidden min-h-0">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-zinc-50/80 dark:bg-zinc-900/60 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-fuchsia-500/15 flex items-center justify-center">
                  <Network className="h-3 w-3 text-fuchsia-600 dark:text-fuchsia-400" />
                </div>
                <div>
                  <p className="text-[12px] font-bold text-foreground leading-tight">Graph Traversal Topology</p>
                  <p className="text-[9px] font-mono text-muted-foreground">Neo4j Cypher multi-hop reasoning</p>
                </div>
              </div>
              <Badge className="bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-400/25 text-[9px] font-mono">
                NEO4J LIVE
              </Badge>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-4 min-h-0">

              {/* Empty topology state */}
              {!latestBot && (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 gap-4">
                  <div className="relative">
                    {/* Animated network nodes */}
                    <div className="w-20 h-20 relative">
                      <div className="absolute inset-0 rounded-full border-2 border-dashed border-fuchsia-200 dark:border-fuchsia-500/20 animate-[spin_8s_linear_infinite]" />
                      <div className="absolute inset-3 rounded-full border border-fuchsia-200 dark:border-fuchsia-500/15 animate-[spin_5s_linear_infinite_reverse]" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Network className="h-7 w-7 text-fuchsia-300 dark:text-fuchsia-600" />
                      </div>
                      {/* Orbital dots */}
                      {[0, 120, 240].map((deg) => (
                        <div
                          key={deg}
                          className="absolute w-2 h-2 rounded-full bg-fuchsia-400 dark:bg-fuchsia-500"
                          style={{
                            top: `calc(50% + ${Math.sin((deg * Math.PI) / 180) * 34}px - 4px)`,
                            left: `calc(50% + ${Math.cos((deg * Math.PI) / 180) * 34}px - 4px)`,
                            opacity: 0.4,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-muted-foreground">Graph topology will appear here</p>
                    <p className="text-[10px] font-mono text-muted-foreground/70 mt-1 max-w-[200px] mx-auto leading-relaxed">
                      After your first question, Neo4j reasoning paths and entity links will be visualised
                    </p>
                  </div>
                </div>
              )}

              {/* Reasoning Paths */}
              {latestBot?.reasoningPath && latestBot.reasoningPath.length > 0 && (
                <div className="space-y-2.5">
                  <p className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-muted-foreground flex items-center gap-1.5">
                    <ChevronRight className="h-2.5 w-2.5 text-fuchsia-500" />
                    Reasoning Paths ({latestBot.reasoningPath.length})
                  </p>
                  {latestBot.reasoningPath.map((r, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: 6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-border space-y-2"
                    >
                      <div className="flex items-center gap-2 text-[11px] font-semibold flex-wrap">
                        <span className="text-foreground truncate max-w-[100px]" title={r.source_entity}>{r.source_entity}</span>
                        <Badge className="bg-fuchsia-500/12 text-fuchsia-600 dark:text-fuchsia-400 border-fuchsia-500/25 text-[9px] font-mono shrink-0">
                          {r.relationship}
                        </Badge>
                        <span className="text-foreground truncate max-w-[100px]" title={r.target_entity}>{r.target_entity}</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] font-mono text-muted-foreground">
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">{r.source_category}</span>
                        <ChevronRight className="h-2.5 w-2.5" />
                        <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800">{r.target_category}</span>
                      </div>
                      {r.evidence_quote && (
                        <p className="text-[9px] font-mono text-muted-foreground italic border-l-2 border-fuchsia-400/40 pl-2 leading-relaxed line-clamp-2">
                          &quot;{r.evidence_quote}&quot;
                        </p>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Related Entities */}
              {latestBot?.relatedEntities && latestBot.relatedEntities.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-muted-foreground flex items-center gap-1.5">
                    <Network className="h-2.5 w-2.5 text-fuchsia-500" />
                    Connected Entities ({latestBot.relatedEntities.length})
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {latestBot.relatedEntities.map((ent) => (
                      <div
                        key={ent.id}
                        className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-border space-y-1"
                      >
                        <p className="text-[11px] font-bold text-foreground truncate" title={ent.label}>{ent.label}</p>
                        <Badge variant="outline" className="text-[8px] border-border text-muted-foreground px-1.5 py-0">
                          {ent.category}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Confidence meter */}
              {latestBot?.confidence !== undefined && (
                <div className="p-3.5 rounded-xl bg-emerald-500/5 dark:bg-emerald-500/5 border border-emerald-500/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-emerald-600 dark:text-emerald-400">
                      RAG Grounding Score
                    </p>
                    <span className="text-[15px] font-black text-emerald-600 dark:text-emerald-400">
                      {latestBot.confidence}%
                    </span>
                  </div>
                  <div className="h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${latestBot.confidence}%` }}
                      transition={{ duration: 0.9, ease: "easeOut" }}
                      className={`h-full rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)] ${
                        latestBot.confidence >= 80
                          ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                          : latestBot.confidence >= 60
                          ? "bg-gradient-to-r from-amber-500 to-yellow-400"
                          : "bg-gradient-to-r from-rose-500 to-red-400"
                      }`}
                    />
                  </div>
                  <p className="text-[9px] font-mono text-muted-foreground">
                    {latestBot.firewallPassed
                      ? "All claims verified against retrieved source evidence"
                      : "⚠ Some claims could not be fully grounded in sources"}
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Sample Questions Card — shown always in right panel */}
          <Card className="rounded-2xl border border-border bg-white dark:bg-zinc-950/90 overflow-hidden shrink-0">
            <div className="px-5 py-3 border-b border-border bg-zinc-50/80 dark:bg-zinc-900/60 flex items-center gap-2">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              <p className="text-[12px] font-bold text-foreground">Sample Questions by Framework</p>
            </div>
            <div className="p-3 space-y-2 max-h-52 overflow-y-auto custom-scrollbar">
              {SAMPLE_QUESTIONS.map((cat) => (
                <div key={cat.category} className="space-y-1">
                  <p className={`text-[9px] font-mono font-bold uppercase tracking-[0.12em] text-${cat.color}-600 dark:text-${cat.color}-400 px-1`}>
                    {cat.category}
                  </p>
                  {cat.questions.slice(0, 2).map((q) => (
                    <button
                      key={q}
                      onClick={() => handleSend(q)}
                      disabled={isThinking}
                      className="w-full text-left text-[10px] font-mono px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-border text-muted-foreground hover:text-foreground hover:border-rose-300 dark:hover:border-pink-500/40 transition-all hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </motion.div>
  )
}
