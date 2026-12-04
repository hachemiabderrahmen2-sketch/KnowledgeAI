
import { useEffect, useState } from "react";
import {
  BookOpen, FileText, Upload, Search, Send,
  Trash2, BrainCircuit, Database, Sparkles,
  Loader2, MessageSquare, X
} from "lucide-react";

import {
  getDashboard, getDocuments, uploadDocument,
  askQuestion, deleteDocument
} from "./services/api";

import "./App.css";

type DocumentItem = {
  id: number;
  filename: string;
  uploaded_at: string;
};

type Source = {
  filename: string;
  content: string;
  score: number;
};

export default function App() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [stats, setStats] = useState({ documents: 0, chunks: 0 });
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function refresh() {
    try {
      const [docs, dashboard] = await Promise.all([
        getDocuments(),
        getDashboard(),
      ]);
      setDocuments(docs);
      setStats(dashboard);
    } catch {
      setError("Cannot connect to KnowledgeAI server.");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleUpload(file?: File) {
    if (!file) return;

    setUploading(true);
    setError("");

    try {
      await uploadDocument(file);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;

    setLoading(true);
    setError("");
    setAnswer("");
    setSources([]);

    try {
      const result = await askQuestion(question);
      setAnswer(result.answer);
      setSources(result.sources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Delete this document?")) return;

    try {
      await deleteDocument(id);
      await refresh();
    } catch {
      setError("Could not delete document.");
    }
  }

  const filteredDocuments = documents.filter(doc =>
    doc.filename.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><BrainCircuit size={25} /></div>
          <div>
            <h2>KnowledgeAI</h2>
            <span>YOUR PRIVATE KNOWLEDGE</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>
        <div className="nav-item active">
          <BookOpen size={18} /> Knowledge Base
        </div>
        <div className="nav-item">
          <MessageSquare size={18} /> AI Assistant
        </div>

        <div className="sidebar-bottom">
          <div className="status-dot" />
          Local AI Search Engine
          <span className="version">v1.0</span>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>Knowledge Base</strong>
          </div>
          <div className="online"><span /> System Online</div>
        </header>

        <section className="welcome">
          <div>
            <span className="eyebrow"><Sparkles size={14} /> DOCUMENT INTELLIGENCE</span>
            <h1>Your knowledge,<br /><span>one question away.</span></h1>
            <p>Upload your documents and discover information through intelligent search.</p>
          </div>
          <div className="hero-icon"><BrainCircuit size={76} /></div>
        </section>

        {error && (
          <div className="error-banner">
            {error}
            <button onClick={() => setError("")}><X size={16} /></button>
          </div>
        )}

        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon purple"><FileText /></div>
            <div><span>Documents</span><h2>{stats.documents}</h2></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon blue"><Database /></div>
            <div><span>Indexed Sections</span><h2>{stats.chunks}</h2></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon green"><Search /></div>
            <div><span>Search Engine</span><h2>Ready</h2></div>
          </div>
        </section>

        <section className="workspace-grid">
          <div className="panel documents-panel">
            <div className="panel-header">
              <div>
                <h3><FileText size={19} /> Your Documents</h3>
                <p>Manage your knowledge sources</p>
              </div>
              <label className="upload-button">
                {uploading ? <Loader2 className="spin" size={17} /> : <Upload size={17} />}
                {uploading ? "Uploading..." : "Upload PDF"}
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  hidden
                  disabled={uploading}
                  onChange={e => {
                    handleUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            <div className="search-box">
              <Search size={17} />
              <input
                placeholder="Search documents..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="document-list">
              {filteredDocuments.map(doc => (
                <div className="document-row" key={doc.id}>
                  <div className="pdf-icon"><FileText size={21} /></div>
                  <div className="document-info">
                    <strong>{doc.filename}</strong>
                    <span>{new Date(doc.uploaded_at).toLocaleDateString()}</span>
                  </div>
                  <button className="delete-button" onClick={() => handleDelete(doc.id)}>
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}

              {filteredDocuments.length === 0 && (
                <div className="empty-state">
                  <FileText size={30} />
                  <strong>No documents found</strong>
                  <span>Upload a PDF to start building your knowledge base.</span>
                </div>
              )}
            </div>
          </div>

          <div className="panel assistant-panel">
            <div className="panel-header">
              <div>
                <h3><Sparkles size={19} /> Ask KnowledgeAI</h3>
                <p>Find answers in your documents</p>
              </div>
              <span className="ai-badge">AI SEARCH</span>
            </div>

            <div className="chat-area">
              {!answer && !loading && (
                <div className="chat-empty">
                  <div className="chat-icon"><MessageSquare size={28} /></div>
                  <h3>What would you like to know?</h3>
                  <p>Ask a question about the information in your uploaded PDFs.</p>
                </div>
              )}

              {loading && (
                <div className="loading-state">
                  <Loader2 className="spin" size={28} />
                  Searching your knowledge base...
                </div>
              )}

              {answer && (
                <div className="answer-block">
                  <div className="answer-title"><Sparkles size={16} /> Search Results</div>
                  <p>{answer}</p>
                  <div className="sources-title">SOURCES ({sources.length})</div>
                  {sources.map((source, index) => (
                    <div className="source-item" key={index}>
                      <FileText size={15} />
                      <div>
                        <strong>{source.filename}</strong>
                        <span>Relevance: {Math.round(source.score * 100)}%</span>
                      </div>
                    </div>
                  ))}
                  <span className="disclaimer">Extracted passages, not AI-generated conclusions.</span>
                </div>
              )}
            </div>

            <form className="question-form" onSubmit={handleAsk}>
              <input
                value={question}
                onChange={e => setQuestion(e.target.value)}
                placeholder="Ask anything about your documents..."
              />
              <button disabled={loading || !question.trim()}>
                <Send size={18} />
              </button>
            </form>
            <div className="privacy-note">Your documents stay on your local server.</div>
          </div>
        </section>
      </main>
    </div>
  );
}
