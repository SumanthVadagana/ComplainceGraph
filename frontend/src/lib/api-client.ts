const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export interface DocumentUploadResponse {
  document_id: string
  filename: string
  file_type: string
  file_size: number
  status: string
  created_at: string
  message: string
}

export interface DocumentProcessResponse {
  document_id: string
  filename: string
  status: string
  chunks_processed: number
  entities_extracted: number
  relationships_extracted: number
  processing_time_sec: number
  message: string
}

export interface DocumentInfo {
  id: string
  filename: string
  file_type: string
  file_size: number
  file_path: string
  status: string
  chunks_count: number
  entities_count: number
  relationships_count: number
  created_at: string
}

export interface GraphStatsResponse {
  total_documents: number
  total_chunks: number
  total_entities: number
  total_relationships: number
  entities_by_category: Record<string, number>
  relationships_by_type: Record<string, number>
  total_vector_points: number
  neo4j_connected: boolean
  qdrant_connected: boolean
}

export interface Citation {
  document_id: string
  filename: string
  chunk_id: string
  snippet: string
  page_or_source?: string
  relevance_score: number
}

export interface ReasoningPath {
  source_entity: string
  source_category: string
  relationship: string
  target_entity: string
  target_category: string
  evidence_quote?: string
}

export interface GraphNode {
  id: string
  label: string
  category: string
  properties?: Record<string, unknown>
}

export interface QAResponse {
  query: string
  framework?: string
  answer: string
  confidence_score: number
  citations: Citation[]
  reasoning_path: ReasoningPath[]
  related_entities: GraphNode[]
  firewall_passed: boolean
  processing_time_sec: number
}

export interface GraphResetResponse {
  status: string
  message: string
  deleted_nodes: number
  deleted_relationships: number
  deleted_documents: number
}

// ----------------------------------------------------------------------
// API Functions with Authorization support
// ----------------------------------------------------------------------

export async function uploadDocumentApi(file: File, token: string | null): Promise<DocumentUploadResponse> {
  const formData = new FormData()
  formData.append("file", file)

  const headers: Record<string, string> = {}
  if (token) {
    headers["Authorization"] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}/api/v1/documents/upload`, {
    method: "POST",
    headers,
    body: formData,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Upload failed with status ${res.status}`)
  }

  return res.json()
}

export async function processDocumentApi(documentId: string, token: string | null): Promise<DocumentProcessResponse> {
  const headers: Record<string, string> = {}
  if (token) {
    headers["Authorization"] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}/api/v1/documents/process/${documentId}`, {
    method: "POST",
    headers,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Processing failed with status ${res.status}`)
  }

  return res.json()
}

export async function listDocumentsApi(token: string | null): Promise<DocumentInfo[]> {
  try {
    const headers: Record<string, string> = {}
    if (token) {
      headers["Authorization"] = `Bearer ${token}`
    }
    const res = await fetch(`${API_BASE}/api/v1/documents`, { headers })
    if (!res.ok) return []
    return res.json()
  } catch (err) {
    console.warn("Could not fetch documents from backend:", err)
    return []
  }
}

export async function getGraphStatsApi(token: string | null): Promise<GraphStatsResponse> {
  try {
    const headers: Record<string, string> = {}
    if (token) {
      headers["Authorization"] = `Bearer ${token}`
    }
    const res = await fetch(`${API_BASE}/api/v1/graph/stats`, { headers })
    if (!res.ok) throw new Error("Stats request failed")
    return res.json()
  } catch (err) {
    console.warn("Could not fetch graph stats from backend, returning fallback:", err)
    return {
      total_documents: 0,
      total_chunks: 0,
      total_entities: 0,
      total_relationships: 0,
      entities_by_category: {},
      relationships_by_type: {},
      total_vector_points: 0,
      neo4j_connected: false,
      qdrant_connected: false,
    }
  }
}

export async function askQuestionApi(
  query: string,
  framework?: string,
  topK: number = 5,
  strictFirewall: boolean = true,
  token?: string | null
): Promise<QAResponse> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (token) {
    headers["Authorization"] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}/api/v1/ask`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      query,
      framework: framework || null,
      top_k: topK,
      strict_firewall: strictFirewall,
    }),
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Question Answering failed with status ${res.status}`)
  }

  return res.json()
}

export async function resetGraphApi(token: string | null): Promise<GraphResetResponse> {
  const headers: Record<string, string> = {}
  if (token) {
    headers["Authorization"] = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}/api/v1/graph/reset`, {
    method: "POST",
    headers,
  })

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}))
    throw new Error(errorData.detail || `Reset failed with status ${res.status}`)
  }

  return res.json()
}
