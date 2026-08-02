"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import {
  Key,
  Database,
  Bell,
  Shield,
  User,
  CheckCircle2,
  ExternalLink,
  Save,
  Eye,
  EyeOff,
  Cpu,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/context/auth-context"

type Section = "profile" | "connections" | "security" | "notifications" | "api"

const SECTIONS = [
  { id: "profile" as Section, label: "Profile", icon: User },
  { id: "connections" as Section, label: "Database Connections", icon: Database },
  { id: "api" as Section, label: "API Keys & Models", icon: Key },
  { id: "security" as Section, label: "Security", icon: Shield },
  { id: "notifications" as Section, label: "Notifications", icon: Bell },
]

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const [activeSection, setActiveSection] = useState<Section>("profile")
  const [saved, setSaved] = useState(false)
  const [showApiKey, setShowApiKey] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="space-y-5 max-w-5xl"
    >
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-foreground tracking-tight">Settings</h1>
        <p className="text-xs font-mono text-muted-foreground mt-1">
          Configure workspace, integrations, API keys, and security preferences
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
        {/* Sidebar Nav */}
        <Card className="p-2 rounded-2xl border border-border bg-white dark:bg-zinc-950/80 lg:h-fit">
          <nav className="space-y-0.5">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveSection(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium text-left transition-all ${
                  activeSection === id
                    ? "bg-rose-500/10 dark:bg-pink-500/15 text-rose-700 dark:text-pink-300 border border-rose-400/30 dark:border-pink-400/30"
                    : "text-muted-foreground hover:text-foreground hover:bg-zinc-100 dark:hover:bg-zinc-900"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${activeSection === id ? "text-rose-600 dark:text-pink-400" : ""}`} />
                {label}
              </button>
            ))}
          </nav>
        </Card>

        {/* Settings Content */}
        <div className="lg:col-span-3 space-y-4">

          {/* PROFILE */}
          {activeSection === "profile" && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
                <h2 className="text-sm font-bold text-foreground mb-4">Operator Profile</h2>
                <div className="flex items-center gap-5 mb-6 pb-6 border-b border-border">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-600 via-pink-500 to-fuchsia-600 dark:from-pink-500 dark:via-fuchsia-400 dark:to-rose-500 flex items-center justify-center text-white text-2xl font-black shadow-[0_0_20px_rgba(236,72,153,0.4)]">
                    {user?.name ? user.name[0].toUpperCase() : <Cpu className="h-6 w-6" />}
                  </div>
                  <div>
                    <p className="text-base font-bold text-foreground">{user?.name || "Operator"}</p>
                    <p className="text-xs font-mono text-rose-600 dark:text-pink-400">{user?.email || ""}</p>
                    <Badge className="mt-1.5 bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-400/30 text-[10px] font-mono">
                      {user?.role || "Auditor"}
                    </Badge>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: "Full Name", value: user?.name || "", placeholder: "Your name" },
                    { label: "Email Address", value: user?.email || "", placeholder: "you@org.com" },
                    { label: "Organization", value: user?.organization || "", placeholder: "ACME Corp" },
                    { label: "Role", value: user?.role || "Auditor", placeholder: "Your role" },
                  ].map((f) => (
                    <div key={f.label} className="space-y-1.5">
                      <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">{f.label}</label>
                      <Input
                        defaultValue={f.value}
                        placeholder={f.placeholder}
                        className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl text-xs"
                      />
                    </div>
                  ))}
                </div>
                <Button onClick={handleSave} className="mt-5 h-9 px-5 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 text-white font-bold rounded-xl text-xs">
                  {saved ? <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Saved!</span> : <span className="flex items-center gap-2"><Save className="h-4 w-4" /> Save Changes</span>}
                </Button>
              </Card>

              <Card className="p-5 rounded-2xl border border-rose-500/20 bg-rose-500/5 dark:bg-rose-500/5">
                <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400 mb-2">Danger Zone</h3>
                <p className="text-xs text-muted-foreground mb-4">These actions are irreversible. Proceed with extreme caution.</p>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={logout} className="h-9 text-xs border-rose-500/40 text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl">
                    Sign Out All Sessions
                  </Button>
                  <Button variant="outline" className="h-9 text-xs border-rose-500/40 text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl">
                    Delete Account
                  </Button>
                </div>
              </Card>
            </motion.div>
          )}

          {/* CONNECTIONS */}
          {activeSection === "connections" && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
                <h2 className="text-sm font-bold text-foreground mb-4">Database Connections</h2>
                <div className="space-y-4">
                  {[
                    { name: "FastAPI Backend", url: "http://localhost:8000", status: "connected", color: "emerald", desc: "Primary compliance reasoning engine" },
                    { name: "SQLite Auth DB", url: "compliance_rag.db", status: "connected", color: "emerald", desc: "User credentials & sessions" },
                    { name: "Neo4j Graph Database", url: "bolt://localhost:7687", status: "demo", color: "amber", desc: "Regulatory knowledge graph storage" },
                    { name: "OpenAI Embeddings", url: "api.openai.com", status: "unconfigured", color: "rose", desc: "text-embedding-3-small model" },
                  ].map((conn) => (
                    <div key={conn.name} className="flex items-center justify-between p-4 rounded-xl border border-border bg-zinc-50 dark:bg-zinc-900">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${
                            conn.status === "connected" ? "bg-emerald-500 animate-pulse" :
                            conn.status === "demo" ? "bg-amber-400" : "bg-zinc-400"
                          }`} />
                          <p className="text-xs font-bold text-foreground">{conn.name}</p>
                        </div>
                        <p className="text-[10px] font-mono text-muted-foreground">{conn.desc}</p>
                        <p className="text-[10px] font-mono text-muted-foreground">{conn.url}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-3">
                        <Badge className={`text-[10px] font-mono ${
                          conn.status === "connected" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-400/30" :
                          conn.status === "demo" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-400/30" :
                          "bg-zinc-100 dark:bg-zinc-900 text-muted-foreground border-border"
                        }`}>
                          {conn.status.toUpperCase()}
                        </Badge>
                        <button className="text-muted-foreground hover:text-foreground transition-colors">
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}

          {/* API KEYS */}
          {activeSection === "api" && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
                <h2 className="text-sm font-bold text-foreground mb-4">API Keys & Model Configuration</h2>
                <div className="space-y-5">
                  {[
                    { label: "OpenAI API Key", placeholder: "sk-...", hint: "Used for GPT-4o reasoning and text-embedding-3-small" },
                    { label: "Neo4j Connection URI", placeholder: "bolt://localhost:7687", hint: "Bolt protocol connection string for graph database" },
                    { label: "Neo4j Username", placeholder: "neo4j", hint: "Database authentication credentials" },
                  ].map((field) => (
                    <div key={field.label} className="space-y-1.5">
                      <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">{field.label}</label>
                      <div className="relative">
                        <Input
                          type={field.label.includes("Key") && !showApiKey ? "password" : "text"}
                          placeholder={field.placeholder}
                          className="h-9 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-rose-500 dark:focus-visible:ring-pink-500 rounded-xl text-xs pr-10"
                        />
                        {field.label.includes("Key") && (
                          <button
                            type="button"
                            onClick={() => setShowApiKey(!showApiKey)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] font-mono text-muted-foreground">{field.hint}</p>
                    </div>
                  ))}

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-mono font-bold uppercase tracking-widest text-muted-foreground">LLM Model</label>
                    <div className="flex gap-2 flex-wrap">
                      {["gpt-4o", "gpt-4-turbo", "gpt-3.5-turbo", "claude-3-opus"].map((m) => (
                        <button
                          key={m}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-medium border transition-all ${
                            m === "gpt-4o"
                              ? "bg-rose-500/15 dark:bg-pink-500/15 text-rose-700 dark:text-pink-300 border-rose-400/30 dark:border-pink-400/30"
                              : "bg-zinc-50 dark:bg-zinc-900 border-border text-muted-foreground hover:border-rose-300 dark:hover:border-pink-400/30"
                          }`}
                        >
                          {m === "gpt-4o" && <CheckCircle2 className="inline h-3 w-3 mr-1" />}
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <Button onClick={handleSave} className="mt-5 h-9 px-5 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 text-white font-bold rounded-xl text-xs">
                  {saved ? <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Saved!</span> : <span className="flex items-center gap-2"><Save className="h-4 w-4" /> Save Configuration</span>}
                </Button>
              </Card>
            </motion.div>
          )}

          {/* SECURITY */}
          {activeSection === "security" && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
              <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
                <h2 className="text-sm font-bold text-foreground mb-4">Security Settings</h2>
                <div className="space-y-4">
                  {[
                    { label: "JWT Authentication", desc: "HS256 signed access tokens with 24h expiration", status: true },
                    { label: "Password Hashing", desc: "SHA-256 HMAC with server-side secret salt", status: true },
                    { label: "HTTPS / TLS Enforcement", desc: "Enable in production with reverse proxy (Nginx/Caddy)", status: false },
                    { label: "Rate Limiting", desc: "API endpoint throttling per IP per minute", status: false },
                    { label: "Audit Logging", desc: "Log all authenticated API requests to SQLite audit trail", status: true },
                  ].map((s) => (
                    <div key={s.label} className="flex items-center justify-between p-4 rounded-xl border border-border bg-zinc-50 dark:bg-zinc-900">
                      <div>
                        <p className="text-xs font-bold text-foreground">{s.label}</p>
                        <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{s.desc}</p>
                      </div>
                      <div className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer ${s.status ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700"}`}>
                        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${s.status ? "translate-x-5" : "translate-x-0.5"}`} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </motion.div>
          )}

          {/* NOTIFICATIONS */}
          {activeSection === "notifications" && (
            <motion.div initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }}>
              <Card className="p-6 rounded-2xl border border-border bg-white dark:bg-zinc-950/80">
                <h2 className="text-sm font-bold text-foreground mb-4">Notification Preferences</h2>
                <div className="space-y-3">
                  {[
                    { label: "Compliance Audit Alerts", desc: "Notify when automated Cypher audits detect gaps", on: true },
                    { label: "Document Processing Complete", desc: "Notify when PDF ingestion pipeline finishes", on: true },
                    { label: "Risk Threshold Breach", desc: "Alert when compliance score drops below 90%", on: true },
                    { label: "Weekly Summary Report", desc: "Weekly digest of compliance posture changes", on: false },
                    { label: "Graph Schema Updates", desc: "Notify when new node types are added to graph", on: false },
                  ].map((n) => (
                    <div key={n.label} className="flex items-center justify-between p-4 rounded-xl border border-border bg-zinc-50 dark:bg-zinc-900">
                      <div>
                        <p className="text-xs font-bold text-foreground">{n.label}</p>
                        <p className="text-[10px] font-mono text-muted-foreground mt-0.5">{n.desc}</p>
                      </div>
                      <div className={`w-10 h-5 rounded-full transition-colors relative cursor-pointer shrink-0 ml-4 ${n.on ? "bg-rose-500 dark:bg-pink-500" : "bg-zinc-300 dark:bg-zinc-700"}`}>
                        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${n.on ? "translate-x-5" : "translate-x-0.5"}`} />
                      </div>
                    </div>
                  ))}
                </div>
                <Button onClick={handleSave} className="mt-5 h-9 px-5 bg-gradient-to-r from-rose-600 to-pink-600 dark:from-pink-500 dark:to-fuchsia-600 text-white font-bold rounded-xl text-xs">
                  {saved ? <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Saved!</span> : <span className="flex items-center gap-2"><Save className="h-4 w-4" /> Save Preferences</span>}
                </Button>
              </Card>
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  )
}
