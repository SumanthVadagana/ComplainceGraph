"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  UploadCloud,
  CheckCircle2,
  Cpu,
  RefreshCw,
  FileText,
  AlertCircle,
  FolderOpen,
  Trash2,
  FileCheck,
  X,
  Database,
  GitBranch,
  Layers,
  Info,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  uploadDocumentApi,
  processDocumentApi,
  listDocumentsApi,
  getGraphStatsApi,
  resetGraphApi,
  DocumentInfo,
  GraphStatsResponse,
} from "@/lib/api-client"
import { useAuth } from "@/context/auth-context"

interface UploadFileItem {
  localId: string
  id?: string
  name: string
  size: string
  type: string
  status: "queued" | "uploading" | "processing" | "done" | "error"
  errorMessage?: string
  entitiesExtracted?: number
  chunksCreated?: number
}

// ─── File type icon helper ────────────────────────────────────────────────────
function fileIcon(type: string) {
  if (type.includes("pdf")) return "📄"
  if (type.includes("audio") || type.includes("mp3") || type.includes("wav")) return "🎵"
  if (type.includes("csv") || type.includes("excel") || type.includes("xlsx")) return "📊"
  if (type.includes("word") || type.includes("docx")) return "📝"
  return "📃"
}

const ACCEPTED = ".pdf,.csv,.xlsx,.xls,.txt,.md,.docx,.mp3,.wav,.m4a"

const PIPELINE_STEPS = [
  { num: 1, label: "Upload & Validate", detail: "Hash-check, MIME detect, store to filesystem", color: "rose" },
  { num: 2, label: "Parse & Chunk", detail: "OCR / Whisper / Pandas · 512-token overlapping windows", color: "fuchsia" },
  { num: 3, label: "Vector Embedding", detail: "OpenAI text-embedding-3-small → Qdrant upsert", color: "emerald" },
  { num: 4, label: "Graph Commit", detail: "GPT-4o-mini LLM extraction → Neo4j Cypher triples", color: "amber" },
]

const SUPPORTED_FORMATS = [
  { ext: "PDF", desc: "Regulatory & policy docs" },
  { ext: "CSV", desc: "Audit logs & data tables" },
  { ext: "XLSX", desc: "Compliance spreadsheets" },
  { ext: "TXT / MD", desc: "Policy text & markdown" },
  { ext: "DOCX", desc: "Word policy documents" },
  { ext: "MP3 / WAV", desc: "Whisper audio transcripts" },
]

export default function UploadPage() {
  const { token } = useAuth()
  const [isDragging, setIsDragging] = useState(false)
  const [uploadStep, setUploadStep] = useState(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [activeStepText, setActiveStepText] = useState("Idle")
  const [files, setFiles] = useState<UploadFileItem[]>([])
  const [documents, setDocuments] = useState<DocumentInfo[]>([])
  const [isLoadingDocs, setIsLoadingDocs] = useState(true)
  const [stats, setStats] = useState<GraphStatsResponse>({
    total_documents: 0, total_chunks: 0, total_entities: 0, total_relationships: 0,
    entities_by_category: {}, relationships_by_type: {}, total_vector_points: 0,
    neo4j_connected: false, qdrant_connected: false,
  })
  const [isResetting, setIsResetting] = useState(false)
  const [resetError, setResetError] = useState("")
  const [successBanner, setSuccessBanner] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  const refreshData = useCallback(async () => {
    const [docs, graphStats] = await Promise.all([listDocumentsApi(token), getGraphStatsApi(token)])
    setDocuments(docs)
    setStats(graphStats)
    setIsLoadingDocs(false)
  }, [token])

  useEffect(() => { refreshData() }, [refreshData])

  const handleFileUpload = async (file: File) => {
    const localId = `file-${Date.now()}`
    const sizeStr = file.size > 1024 * 1024
      ? `${(file.size / 1024 / 1024).toFixed(1)} MB`
      : `${(file.size / 1024).toFixed(1)} KB`

    const newFile: UploadFileItem = {
      localId,
      name: file.name,
      size: sizeStr,
      type: file.type || file.name.split(".").pop() || "unknown",
      status: "uploading",
    }
    setFiles((prev) => [newFile, ...prev])
    setIsProcessing(true)
    setUploadStep(1)
    setActiveStepText("Uploading & validating document…")
    setSuccessBanner("")

    try {
      const uploadResult = await uploadDocumentApi(file, token)
      const docId = uploadResult.document_id

      setFiles((prev) => prev.map((f) =>
        f.localId === localId ? { ...f, id: docId, status: "processing" } : f
      ))

      setUploadStep(2)
      setActiveStepText("Parsing content and creating overlapping chunks…")
      await new Promise((r) => setTimeout(r, 700))

      setUploadStep(3)
      setActiveStepText("Generating vector embeddings and syncing to Qdrant…")
      await new Promise((r) => setTimeout(r, 700))

      setUploadStep(4)
      setActiveStepText("Extracting entities and committing to Neo4j graph…")

      const processResult = await processDocumentApi(docId, token)

      setFiles((prev) => prev.map((f) =>
        f.localId === localId
          ? { ...f, status: "done", entitiesExtracted: processResult.entities_extracted, chunksCreated: processResult.chunks_processed }
          : f
      ))
      setActiveStepText(`Done — ${processResult.entities_extracted} entities, ${processResult.chunks_processed} chunks`)
      setSuccessBanner(`"${file.name}" processed successfully: ${processResult.entities_extracted} entities extracted, ${processResult.chunks_processed} chunks indexed.`)
      await refreshData()
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Processing failed"
      setFiles((prev) => prev.map((f) =>
        f.localId === localId ? { ...f, status: "error", errorMessage: msg } : f
      ))
      setActiveStepText("Error: " + msg)
    } finally {
      setIsProcessing(false)
      setUploadStep(0)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped) handleFileUpload(dropped)
  }

  const handleResetGraph = async () => {
    if (!confirm(
      "This will permanently delete:\n• All Neo4j graph nodes and relationships\n• All Qdrant vector embeddings\n• All document records\n\nAre you sure?"
    )) return
    setIsResetting(true)
    setResetError("")
    try {
      const result = await resetGraphApi(token)
      setFiles([])
      setSuccessBanner(`Graph reset complete — ${result.deleted_nodes} nodes, ${result.deleted_relationships} relationships deleted.`)
      await refreshData()
    } catch (err) {
      setResetError(err instanceof Error ? err.message : "Reset failed")
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5 max-w-5xl"
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">
            Upload{" "}
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-rose-600 to-fuchsia-600 dark:from-pink-400 dark:to-fuchsia-300">
              & Process
            </span>{" "}
            Documents
          </h1>
          <p className="text-[11px] font-mono text-muted-foreground mt-1">
            Ingest regulatory PDFs, audio transcripts, CSV audit logs, Excel sheets & policies into Neo4j + Qdrant
          </p>
        </div>
        <Button
          variant="outline"
          onClick={handleResetGraph}
          disabled={isResetting || isProcessing}
          className="h-9 px-3.5 border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:border-rose-400 dark:hover:border-rose-400/50 text-[11px] font-mono rounded-xl flex items-center gap-2 shrink-0 transition-all"
        >
          {isResetting ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          {isResetting ? "Resetting…" : "Reset Graph & Vectors"}
        </Button>
      </div>

      {/* ── Banners ─────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {successBanner && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="flex items-start gap-3 px-4 py-3 rounded-xl toast-success text-[11px] font-mono">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-px" />
              <span className="flex-1">{successBanner}</span>
              <button onClick={() => setSuccessBanner("")} className="opacity-60 hover:opacity-100 shrink-0">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
        {resetError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="flex items-start gap-3 px-4 py-3 rounded-xl toast-error text-[11px] font-mono">
              <AlertCircle className="h-4 w-4 shrink-0 mt-px" />
              <div className="flex-1">
                <p className="font-bold">Reset failed</p>
                <p className="opacity-80 mt-0.5">{resetError}</p>
              </div>
              <button onClick={() => setResetError("")} className="opacity-60 hover:opacity-100 shrink-0">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* ── Left Column: Drop Zone + Queue + Corpus ─────────────────────── */}
        <div className="lg:col-span-3 space-y-4">

          {/* Drop Zone */}
          <motion.div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            animate={{ scale: isDragging ? 1.015 : 1 }}
            transition={{ duration: 0.15 }}
            className={`relative rounded-2xl border-2 border-dashed transition-all duration-200 p-10 flex flex-col items-center justify-center text-center cursor-pointer min-h-[260px] ${
              isDragging
                ? "border-rose-500 dark:border-pink-400 bg-gradient-to-br from-rose-500/5 to-fuchsia-500/5 shadow-[0_0_40px_rgba(236,72,153,0.12)]"
                : isProcessing
                ? "border-fuchsia-400/60 dark:border-fuchsia-500/60 bg-fuchsia-500/3"
                : "border-border hover:border-rose-400/60 dark:hover:border-pink-500/50 bg-white dark:bg-zinc-950/80 hover:bg-rose-500/[0.02] hover:shadow-sm " + (documents.length === 0 && !isLoadingDocs ? "border-rose-300 dark:border-pink-500/30 shadow-[0_0_20px_rgba(244,63,94,0.1)] hover:border-rose-400 dark:hover:border-pink-400/50" : "")
            }`}
            onClick={() => !isProcessing && inputRef.current?.click()}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) { handleFileUpload(f); e.target.value = "" }
              }}
            />

            {/* Upload icon */}
            <motion.div
              animate={{
                scale: isDragging ? 1.15 : isProcessing ? [1, 1.05, 1] : 1,
              }}
              transition={isProcessing ? { repeat: Infinity, duration: 1.5 } : { duration: 0.2 }}
              className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-5 transition-all ${
                isDragging
                  ? "bg-rose-500/20 dark:bg-pink-500/20 shadow-[0_0_30px_rgba(236,72,153,0.3)]"
                  : isProcessing
                  ? "bg-fuchsia-500/15 shadow-[0_0_20px_rgba(217,70,239,0.2)]"
                  : "bg-rose-500/8 dark:bg-pink-500/10"
              }`}
            >
              {isProcessing ? (
                <RefreshCw className="h-7 w-7 text-fuchsia-600 dark:text-fuchsia-400 animate-spin" />
              ) : (
                <UploadCloud className={`h-7 w-7 ${isDragging ? "text-rose-600 dark:text-pink-400" : "text-rose-400 dark:text-pink-500"}`} />
              )}
            </motion.div>

            <h3 className="text-[15px] font-bold text-foreground mb-1.5">
              {isDragging
                ? "Release to ingest document"
                : isProcessing
                ? activeStepText
                : "Drop a document here or browse"}
            </h3>
            <p className="text-[11px] font-mono text-muted-foreground mb-5 max-w-xs leading-relaxed">
              PDF · CSV · XLSX · TXT · DOCX · MP3 / WAV · Max 50 MB
            </p>

            {!isProcessing && (
              <Button
                type="button"
                disabled={isProcessing}
                className="h-9 px-6 bg-gradient-to-r from-rose-600 via-pink-600 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-500 dark:to-rose-500 text-white font-bold rounded-xl text-[12px] shadow-[0_0_20px_rgba(236,72,153,0.3)] hover:shadow-[0_0_28px_rgba(236,72,153,0.45)] hover:opacity-95 transition-all"
                onClick={(e) => { e.stopPropagation(); inputRef.current?.click() }}
              >
                <FolderOpen className="h-3.5 w-3.5 mr-2" /> Browse Local File
              </Button>
            )}
          </motion.div>

          {/* Supported Formats Guide */}
          <div className="grid grid-cols-3 gap-2">
            {SUPPORTED_FORMATS.map(({ ext, desc }) => (
              <div key={ext} className="flex items-center gap-2 p-2.5 rounded-xl bg-white dark:bg-zinc-950/80 border border-border text-left">
                <div className="w-7 h-7 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-border flex items-center justify-center text-sm shrink-0">
                  {fileIcon(ext.toLowerCase())}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold font-mono text-foreground">{ext}</p>
                  <p className="text-[9px] font-mono text-muted-foreground truncate">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Upload Queue */}
          <AnimatePresence>
            {files.length > 0 && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}>
                <Card className="p-4 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[12px] font-bold text-foreground flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-fuchsia-500" />
                      Processing Queue ({files.length})
                    </p>
                    <button
                      onClick={() => setFiles([])}
                      className="text-[10px] font-mono text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    >
                      <X className="h-2.5 w-2.5" /> Clear
                    </button>
                  </div>
                  <div className="space-y-2">
                    {files.map((f) => (
                      <motion.div
                        key={f.localId}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-border"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-base shrink-0">{fileIcon(f.type)}</span>
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-foreground truncate max-w-[180px]">{f.name}</p>
                            <p className="text-[9px] font-mono text-muted-foreground">{f.size}</p>
                          </div>
                        </div>
                        <div className="shrink-0 ml-2">
                          {f.status === "done" && (
                            <div className="flex items-center gap-1.5">
                              {f.entitiesExtracted !== undefined && (
                                <span className="text-[9px] font-mono text-muted-foreground">{f.entitiesExtracted} entities</span>
                              )}
                              <Badge className="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25 text-[9px] flex items-center gap-1">
                                <CheckCircle2 className="h-2.5 w-2.5" /> Done
                              </Badge>
                            </div>
                          )}
                          {(f.status === "uploading" || f.status === "processing") && (
                            <Badge className="bg-rose-500/12 dark:bg-pink-500/12 text-rose-600 dark:text-pink-400 border-rose-500/25 text-[9px] flex items-center gap-1">
                              <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                              {f.status === "uploading" ? "Uploading" : "Processing"}
                            </Badge>
                          )}
                          {f.status === "error" && (
                            <div className="flex flex-col items-end gap-0.5">
                              <Badge className="bg-rose-500/12 text-rose-600 border-rose-500/25 text-[9px] flex items-center gap-1">
                                <AlertCircle className="h-2.5 w-2.5" /> Error
                              </Badge>
                              {f.errorMessage && (
                                <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400 max-w-[200px] break-words line-clamp-2 text-right" title={f.errorMessage}>
                                  {f.errorMessage}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Active Corpus Documents */}
          <Card className="p-4 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
            <div className="flex items-center justify-between mb-3">
              <p className="text-[12px] font-bold text-foreground flex items-center gap-2">
                <FileCheck className="h-3.5 w-3.5 text-emerald-500" />
                Active Corpus ({documents.length} document{documents.length !== 1 ? "s" : ""})
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={refreshData}
                className="h-6 text-[10px] font-mono text-muted-foreground hover:text-foreground px-2 gap-1"
              >
                <RefreshCw className="h-2.5 w-2.5" /> Refresh
              </Button>
            </div>
            <div className="space-y-1.5 max-h-[240px] overflow-y-auto custom-scrollbar">
              {isLoadingDocs ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 rounded-xl skeleton" />
                ))
              ) : documents.length > 0 ? (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 border border-border text-[11px] font-mono group hover:border-rose-200 dark:hover:border-pink-500/20 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="h-3.5 w-3.5 text-rose-500 dark:text-pink-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-foreground truncate max-w-[180px]">{doc.filename}</p>
                        <p className="text-[9px] text-muted-foreground">
                          {doc.file_type.toUpperCase()} · {(doc.file_size / 1024).toFixed(1)} KB · {new Date(doc.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        {doc.chunks_count}c
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-pink-400 border border-rose-500/20">
                        {doc.entities_count}e
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-border flex items-center justify-center">
                    <FolderOpen className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-muted-foreground">No documents ingested yet</p>
                    <p className="text-[10px] font-mono text-muted-foreground/70 mt-1">
                      Upload a PDF, CSV, audio or text file to begin building your knowledge graph
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* ── Right Column: Pipeline + Stats ──────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">

          {/* Pipeline Telemetry */}
          <Card className="p-5 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
            <div className="flex items-center justify-between mb-4">
              <p className="text-[12px] font-bold text-foreground flex items-center gap-2">
                <Cpu className="h-3.5 w-3.5 text-rose-600 dark:text-pink-400" />
                Pipeline Telemetry
              </p>
              <Badge
                className={`text-[9px] font-mono transition-all ${
                  isProcessing
                    ? "bg-rose-500/12 dark:bg-pink-500/12 text-rose-700 dark:text-pink-300 border-rose-400/30 badge-live"
                    : "bg-zinc-100 dark:bg-zinc-900 text-muted-foreground border-border"
                }`}
              >
                {isProcessing ? "● RUNNING" : "◌ IDLE"}
              </Badge>
            </div>

            <div className="space-y-2.5">
              {PIPELINE_STEPS.map((step) => {
                const done = uploadStep > step.num
                const active = uploadStep === step.num && isProcessing
                return (
                  <motion.div
                    key={step.num}
                    animate={{
                      borderColor: done
                        ? "rgba(16,185,129,0.25)"
                        : active
                        ? "rgba(236,72,153,0.3)"
                        : undefined,
                    }}
                    className={`p-3 rounded-xl border transition-all ${
                      done
                        ? "bg-emerald-50 dark:bg-emerald-500/5 border-emerald-500/30 dark:border-emerald-500/20"
                        : active
                        ? "bg-rose-50 dark:bg-pink-500/5 border-rose-400/50 dark:border-pink-400/30 shadow-[0_0_15px_rgba(244,63,94,0.08)]"
                        : "bg-zinc-50 dark:bg-zinc-900/80 border-border"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-[9px] font-mono font-bold ${
                          done ? "text-emerald-600 dark:text-emerald-400" :
                          active ? "text-rose-600 dark:text-pink-400" :
                          "text-muted-foreground"
                        }`}>
                          {done ? "✓" : active ? "●" : `${step.num}`}
                        </span>
                        <span className={`text-[11px] font-semibold ${
                          done ? "text-emerald-700 dark:text-emerald-300" :
                          active ? "text-foreground" : "text-muted-foreground"
                        }`}>
                          {step.label}
                        </span>
                      </div>
                      {active && <RefreshCw className="h-3.5 w-3.5 text-rose-500 dark:text-pink-400 animate-spin shrink-0" />}
                      {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                    </div>
                    <p className="text-[9px] font-mono text-muted-foreground pl-5 leading-relaxed">{step.detail}</p>
                    {active && (
                      <div className="mt-2 pl-5">
                        <div className="h-0.5 w-full bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                          <motion.div
                            animate={{ x: ["-100%", "100%"] }}
                            transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                            className="h-full w-1/3 bg-gradient-to-r from-rose-500 to-pink-400 dark:from-pink-400 dark:to-fuchsia-400 rounded-full"
                          />
                        </div>
                        <p className="text-[9px] font-mono text-rose-600 dark:text-pink-400 mt-1">{activeStepText}</p>
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </div>
          </Card>

          {/* Live Corpus Stats */}
          <Card className="p-5 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
            <div className="flex items-center justify-between mb-4">
              <p className="text-[12px] font-bold text-foreground flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-fuchsia-600 dark:text-fuchsia-400" />
                Knowledge Corpus
              </p>
              <div className="flex items-center gap-2">
                <span className={`w-1.5 h-1.5 rounded-full ${stats.neo4j_connected ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"}`} />
                <span className="text-[9px] font-mono text-muted-foreground">{stats.neo4j_connected ? "Neo4j Online" : "Neo4j Offline"}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: "Documents", value: stats.total_documents, icon: FileText, color: "text-rose-600 dark:text-pink-400", bg: "bg-rose-500/8" },
                { label: "Chunks", value: stats.total_chunks, icon: Layers, color: "text-fuchsia-600 dark:text-fuchsia-400", bg: "bg-fuchsia-500/8" },
                { label: "Entities", value: stats.total_entities, icon: Database, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500/8" },
                { label: "Graph Edges", value: stats.total_relationships, icon: GitBranch, color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/8" },
              ].map(({ label, value, icon: Icon, color, bg }) => (
                <div key={label} className={`p-3 rounded-xl ${bg} border border-border text-center`}>
                  <Icon className={`h-3.5 w-3.5 ${color} mx-auto mb-1`} />
                  <p className={`text-xl font-black ${color}`}>{value.toLocaleString()}</p>
                  <p className="text-[9px] font-mono text-muted-foreground mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {/* Vector points */}
            <div className="mt-3 px-3 py-2 rounded-xl bg-violet-500/8 border border-violet-500/20 flex items-center justify-between">
              <span className="text-[10px] font-mono text-violet-600 dark:text-violet-400">Qdrant Vector Points</span>
              <span className="text-[13px] font-black text-violet-600 dark:text-violet-400">{stats.total_vector_points.toLocaleString()}</span>
            </div>
          </Card>

          {/* Tips card */}
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/25 space-y-2">
            <p className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Info className="h-3 w-3" /> Demo Tips
            </p>
            <ul className="text-[10px] font-mono text-amber-700/80 dark:text-amber-300/80 space-y-1 leading-relaxed">
              <li>• Upload a GDPR, HIPAA or SOC2 PDF first</li>
              <li>• Processing takes ~10–30s depending on file size</li>
              <li>• Ask questions after processing completes</li>
              <li>• Neo4j/Qdrant must be running for graph features</li>
            </ul>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
