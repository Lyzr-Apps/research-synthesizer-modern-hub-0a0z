'use client'

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import {
  HiOutlineSearch,
  HiOutlineDocumentText,
  HiOutlineClipboardCopy,
  HiOutlineCheck,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineExternalLink,
  HiOutlineMenuAlt2,
  HiOutlineClock,
  HiOutlineX,
  HiOutlineLightBulb,
  HiOutlineBookOpen,
} from 'react-icons/hi'

// ─── Constants ──────────────────────────────────────────────
const MANAGER_AGENT_ID = '699f15548330198bb4d923f6'
const HISTORY_KEY = 'researchiq_history'

// ─── Interfaces ─────────────────────────────────────────────
interface ReportSection {
  heading: string
  content: string
  bullet_points: string[]
}

interface Citation {
  title: string
  url: string
}

interface ResearchReport {
  id: string
  topic: string
  timestamp: string
  executive_summary: string
  sections: ReportSection[]
  key_takeaways: string[]
  citations: Citation[]
  raw_text?: string
}

interface AgentInfo {
  id: string
  name: string
  role: string
}

// ─── Sample Data ────────────────────────────────────────────
const SAMPLE_REPORT: ResearchReport = {
  id: 'sample-001',
  topic: 'The Impact of Generative AI on Enterprise Productivity',
  timestamp: new Date().toISOString(),
  executive_summary:
    'Generative AI is reshaping enterprise workflows at an unprecedented pace. Organizations adopting AI-powered tools report productivity gains of 20-40% across knowledge work functions. However, successful deployment requires strategic alignment, robust data governance, and workforce upskilling. This report examines the current landscape, key adoption patterns, and strategic implications for business leaders.',
  sections: [
    {
      heading: 'Market Overview and Adoption Trends',
      content:
        'The enterprise AI market is projected to reach $118.6 billion by 2025, with generative AI representing the fastest-growing segment. According to McKinsey, 65% of organizations are regularly using generative AI in at least one business function, nearly double from ten months prior.',
      bullet_points: [
        'Global enterprise AI spending grew 42% year-over-year in 2024',
        'Top adopting sectors: financial services, healthcare, and technology',
        'Small and mid-size enterprises are accelerating adoption through SaaS-based AI tools',
        'North America leads adoption at 48%, followed by Europe at 31%',
      ],
    },
    {
      heading: 'Productivity Impact Analysis',
      content:
        'Research from Stanford and MIT demonstrates that AI coding assistants improve developer productivity by 26-56%. Customer service teams using AI see resolution times drop by 35%, while content creation cycles are shortened by up to 70%.',
      bullet_points: [
        'Software development: 26-56% productivity improvement with AI pair programming',
        'Customer support: 35% faster resolution, 14% increase in satisfaction scores',
        'Marketing content: 70% reduction in initial draft creation time',
        'Data analysis: Complex queries completed 4x faster with AI assistance',
      ],
    },
    {
      heading: 'Strategic Considerations and Risks',
      content:
        'While the productivity gains are compelling, organizations must navigate challenges around data privacy, model reliability, and workforce displacement. Companies that approach AI as a complement to human expertise -- rather than a replacement -- achieve the highest returns on investment.',
      bullet_points: [
        'Data governance frameworks are essential before enterprise-wide deployment',
        'Hallucination rates remain a concern for high-stakes decision-making',
        'Workforce reskilling programs correlate with 3x higher AI ROI',
        'Regulatory compliance varies significantly across jurisdictions',
      ],
    },
  ],
  key_takeaways: [
    'Generative AI adoption has doubled in the past year, signaling a tipping point for enterprise integration.',
    'Productivity gains of 20-40% are achievable but require thoughtful implementation and change management.',
    'Data governance and compliance must precede scaling AI deployments to mitigate risk.',
    'Organizations investing in workforce upskilling see significantly higher returns on their AI investments.',
    'The competitive gap between AI adopters and laggards is widening rapidly across all industries.',
  ],
  citations: [
    {
      title: 'McKinsey Global Survey on AI',
      url: 'https://www.mckinsey.com/capabilities/quantumblack/our-insights/the-state-of-ai',
    },
    {
      title: 'Stanford HAI - AI Index Report 2024',
      url: 'https://aiindex.stanford.edu/report/',
    },
    {
      title: 'MIT Sloan - Generative AI at Work',
      url: 'https://mitsloan.mit.edu/ideas-made-to-matter/generative-ai-work',
    },
    {
      title: 'Gartner - Enterprise AI Market Forecast',
      url: 'https://www.gartner.com/en/newsroom/press-releases',
    },
  ],
}

// ─── Agent Info ─────────────────────────────────────────────
const AGENTS: AgentInfo[] = [
  { id: '699f15548330198bb4d923f6', name: 'Research Coordinator', role: 'Manager -- orchestrates research workflow' },
  { id: '699f15424e9a6132486b7429', name: 'Web Research Agent', role: 'Gathers sources and data from the web' },
  { id: '699f1542d5b1b4a24102592e', name: 'Report Synthesis Agent', role: 'Synthesizes findings into structured reports' },
]

// ─── ErrorBoundary ──────────────────────────────────────────
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-accent text-accent-foreground rounded-lg text-sm font-medium"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Markdown Renderer ──────────────────────────────────────
function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif tracking-wide">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-serif tracking-wide">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-serif tracking-wide">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ─── Response Parser ────────────────────────────────────────
function parseAgentResponse(result: any): ResearchReport | null {
  if (!result?.success) return null

  let data = result?.response?.result
  if (!data) return null

  // If data is a string, try to parse it
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      // It might be plain text -- return as raw
      return {
        id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
        topic: '',
        timestamp: new Date().toISOString(),
        executive_summary: '',
        sections: [],
        key_takeaways: [],
        citations: [],
        raw_text: data,
      }
    }
  }

  // If wrapped in another result/response layer, unwrap
  if (data?.result && typeof data.result === 'object') {
    data = data.result
  }
  if (data?.response && typeof data.response === 'object' && data.response?.result) {
    data = data.response.result
  }

  const executiveSummary =
    data?.executive_summary || data?.executiveSummary || ''
  const rawSections = Array.isArray(data?.sections) ? data.sections : []
  const sections: ReportSection[] = rawSections.map((s: any) => ({
    heading: s?.heading || s?.title || 'Untitled Section',
    content: s?.content || s?.text || s?.body || '',
    bullet_points: Array.isArray(s?.bullet_points)
      ? s.bullet_points
      : Array.isArray(s?.bulletPoints)
      ? s.bulletPoints
      : Array.isArray(s?.bullets)
      ? s.bullets
      : [],
  }))
  const keyTakeaways = Array.isArray(data?.key_takeaways)
    ? data.key_takeaways
    : Array.isArray(data?.keyTakeaways)
    ? data.keyTakeaways
    : []
  const rawCitations = Array.isArray(data?.citations) ? data.citations : []
  const citations: Citation[] = rawCitations.map((c: any) => ({
    title: c?.title || c?.name || 'Source',
    url: c?.url || c?.link || '#',
  }))

  // Fallback: if no structured data was found, try extracting text
  const hasStructured = executiveSummary || sections.length > 0 || keyTakeaways.length > 0
  if (!hasStructured) {
    const fallbackText =
      result?.response?.message ||
      result?.response?.result?.text ||
      result?.response?.result?.message ||
      (typeof result?.response?.result === 'string' ? result.response.result : '')
    if (fallbackText) {
      return {
        id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
        topic: '',
        timestamp: new Date().toISOString(),
        executive_summary: '',
        sections: [],
        key_takeaways: [],
        citations: [],
        raw_text: fallbackText,
      }
    }
  }

  return {
    id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(),
    topic: '',
    timestamp: new Date().toISOString(),
    executive_summary: executiveSummary,
    sections,
    key_takeaways: keyTakeaways,
    citations,
  }
}

// ─── Format Report for Copy ─────────────────────────────────
function formatReportText(report: ResearchReport): string {
  const lines: string[] = []
  lines.push(`RESEARCH REPORT: ${report.topic}`)
  lines.push(`Generated: ${new Date(report.timestamp).toLocaleString()}`)
  lines.push('')

  if (report.raw_text) {
    lines.push(report.raw_text)
    return lines.join('\n')
  }

  if (report.executive_summary) {
    lines.push('EXECUTIVE SUMMARY')
    lines.push(report.executive_summary)
    lines.push('')
  }

  if (Array.isArray(report.sections)) {
    for (const section of report.sections) {
      lines.push(section.heading?.toUpperCase() || 'SECTION')
      if (section.content) lines.push(section.content)
      if (Array.isArray(section.bullet_points)) {
        for (const bp of section.bullet_points) {
          lines.push(`- ${bp}`)
        }
      }
      lines.push('')
    }
  }

  if (Array.isArray(report.key_takeaways) && report.key_takeaways.length > 0) {
    lines.push('KEY TAKEAWAYS')
    report.key_takeaways.forEach((t, i) => {
      lines.push(`${i + 1}. ${t}`)
    })
    lines.push('')
  }

  if (Array.isArray(report.citations) && report.citations.length > 0) {
    lines.push('CITATIONS')
    for (const c of report.citations) {
      lines.push(`- ${c.title}: ${c.url}`)
    }
  }

  return lines.join('\n')
}

// ─── Loading Phase Steps ────────────────────────────────────
function LoadingState() {
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => {
      setPhase(1)
    }, 4000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="space-y-8 py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Phase indicators */}
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full ${phase >= 0 ? 'bg-accent/20 text-accent' : 'bg-muted text-muted-foreground'} transition-colors duration-500`}>
              <HiOutlineSearch className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className={`text-sm font-medium font-serif tracking-wide ${phase >= 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                Researching sources...
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Scanning the web for relevant data and insights
              </p>
            </div>
            {phase >= 1 && (
              <HiOutlineCheck className="w-5 h-5 text-accent" />
            )}
            {phase < 1 && (
              <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full ${phase >= 1 ? 'bg-accent/20 text-accent' : 'bg-muted text-muted-foreground'} transition-colors duration-500`}>
              <HiOutlineDocumentText className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className={`text-sm font-medium font-serif tracking-wide ${phase >= 1 ? 'text-foreground' : 'text-muted-foreground'}`}>
                Synthesizing report...
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Organizing findings into a structured intelligence report
              </p>
            </div>
            {phase >= 1 && (
              <div className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            )}
          </div>
        </div>

        {/* Skeleton placeholders */}
        <div className="space-y-4 mt-8">
          <div className="h-6 bg-muted rounded-lg animate-pulse w-3/4" />
          <div className="h-4 bg-muted rounded-lg animate-pulse w-full" />
          <div className="h-4 bg-muted rounded-lg animate-pulse w-5/6" />
          <div className="h-4 bg-muted rounded-lg animate-pulse w-2/3" />
          <div className="mt-6 space-y-3">
            <div className="h-20 bg-muted rounded-lg animate-pulse" />
            <div className="h-20 bg-muted rounded-lg animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Collapsible Section ────────────────────────────────────
function ReportSectionCard({
  section,
  index,
  defaultExpanded,
}: {
  section: ReportSection
  index: number
  defaultExpanded: boolean
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)

  return (
    <div className="bg-card border border-border rounded-lg shadow-md overflow-hidden transition-all duration-300">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-secondary/50 transition-colors duration-200"
      >
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center w-7 h-7 rounded-full bg-accent/15 text-accent text-xs font-semibold">
            {index + 1}
          </span>
          <h3 className="font-serif font-semibold text-base tracking-wide text-foreground">
            {section.heading || 'Section'}
          </h3>
        </div>
        {expanded ? (
          <HiOutlineChevronUp className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        ) : (
          <HiOutlineChevronDown className="w-5 h-5 text-muted-foreground flex-shrink-0" />
        )}
      </button>
      {expanded && (
        <div className="px-6 pb-5 space-y-4">
          {section.content && (
            <div className="text-sm text-foreground/90 leading-relaxed">
              {renderMarkdown(section.content)}
            </div>
          )}
          {Array.isArray(section.bullet_points) && section.bullet_points.length > 0 && (
            <ul className="space-y-2 ml-1">
              {section.bullet_points.map((bp, bpi) => (
                <li key={bpi} className="flex items-start gap-2.5 text-sm text-foreground/85 leading-relaxed">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
                  <span>{formatInline(bp || '')}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

// ─── History Item ───────────────────────────────────────────
function HistoryItem({
  report,
  isActive,
  onClick,
}: {
  report: ResearchReport
  isActive: boolean
  onClick: () => void
}) {
  const dateStr = useMemo(() => {
    try {
      return new Date(report.timestamp).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return ''
    }
  }, [report.timestamp])

  const excerpt = useMemo(() => {
    const text = report.executive_summary || report.raw_text || ''
    return text.length > 80 ? text.slice(0, 80) + '...' : text
  }, [report.executive_summary, report.raw_text])

  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 rounded-lg transition-all duration-200 border ${isActive ? 'bg-accent/10 border-accent/30' : 'bg-transparent border-transparent hover:bg-secondary/60'}`}
    >
      <p className="text-sm font-medium text-foreground truncate font-serif tracking-wide">
        {report.topic || 'Untitled Report'}
      </p>
      <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
        <HiOutlineClock className="w-3 h-3" />
        <span>{dateStr}</span>
      </div>
      {excerpt && (
        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2 leading-relaxed">
          {excerpt}
        </p>
      )}
    </button>
  )
}

// ─── Main Page Component ────────────────────────────────────
export default function Page() {
  // State
  const [topic, setTopic] = useState('')
  const [loading, setLoading] = useState(false)
  const [currentReport, setCurrentReport] = useState<ResearchReport | null>(null)
  const [history, setHistory] = useState<ResearchReport[]>([])
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [historyFilter, setHistoryFilter] = useState('')
  const [copied, setCopied] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleDataOn, setSampleDataOn] = useState(false)
  const [lastTopic, setLastTopic] = useState('')

  const reportAreaRef = useRef<HTMLDivElement>(null)

  // Load history from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY)
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed)) {
          setHistory(parsed)
        }
      }
    } catch {
      // ignore
    }
  }, [])

  // Save history to localStorage
  const saveHistory = useCallback((newHistory: ResearchReport[]) => {
    setHistory(newHistory)
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(newHistory))
    } catch {
      // ignore
    }
  }, [])

  // Toggle sample data
  useEffect(() => {
    if (sampleDataOn) {
      setCurrentReport(SAMPLE_REPORT)
      setTopic(SAMPLE_REPORT.topic)
    } else {
      if (currentReport?.id === SAMPLE_REPORT.id) {
        setCurrentReport(null)
        setTopic('')
      }
    }
  }, [sampleDataOn])

  // Generate report
  const handleGenerate = useCallback(async () => {
    if (!topic.trim()) return
    setLoading(true)
    setError(null)
    setCurrentReport(null)
    setLastTopic(topic.trim())
    setActiveAgentId(MANAGER_AGENT_ID)

    try {
      const result = await callAIAgent(topic.trim(), MANAGER_AGENT_ID)
      setActiveAgentId(null)

      if (!result?.success) {
        setError(result?.error || result?.response?.message || 'Failed to generate report. Please try again.')
        setLoading(false)
        return
      }

      const report = parseAgentResponse(result)
      if (!report) {
        setError('Unable to parse the agent response. Please try a different topic.')
        setLoading(false)
        return
      }

      report.topic = topic.trim()
      setCurrentReport(report)

      // Save to history
      const newHistory = [report, ...history].slice(0, 50)
      saveHistory(newHistory)

      // Scroll to report
      setTimeout(() => {
        reportAreaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 200)
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred.')
      setActiveAgentId(null)
    }

    setLoading(false)
  }, [topic, history, saveHistory])

  // Retry
  const handleRetry = useCallback(() => {
    if (lastTopic) {
      setTopic(lastTopic)
      setError(null)
      setTimeout(() => {
        handleGenerate()
      }, 0)
    }
  }, [lastTopic, handleGenerate])

  // Copy report
  const handleCopy = useCallback(async () => {
    if (!currentReport) return
    const text = formatReportText(currentReport)
    const success = await copyToClipboard(text)
    if (success) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [currentReport])

  // Load history item
  const handleLoadHistory = useCallback((report: ResearchReport) => {
    setCurrentReport(report)
    setTopic(report.topic || '')
    setError(null)
    setSampleDataOn(false)
  }, [])

  // Filtered history
  const filteredHistory = useMemo(() => {
    if (!historyFilter.trim()) return history
    const q = historyFilter.toLowerCase()
    return history.filter(
      (r) =>
        (r.topic || '').toLowerCase().includes(q) ||
        (r.executive_summary || '').toLowerCase().includes(q)
    )
  }, [history, historyFilter])

  // Handle key press on input
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !loading) {
        handleGenerate()
      }
    },
    [handleGenerate, loading]
  )

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        {/* ─── Header ──────────────────────────────────────── */}
        <header className="sticky top-0 z-30 bg-background/95 backdrop-blur-sm border-b border-border">
          <div className="flex items-center justify-between px-5 py-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-2 rounded-lg hover:bg-secondary transition-colors duration-200"
                aria-label="Toggle sidebar"
              >
                <HiOutlineMenuAlt2 className="w-5 h-5 text-foreground" />
              </button>
              <div>
                <h1 className="text-xl font-bold font-serif tracking-wide text-foreground">
                  ResearchIQ
                </h1>
                <p className="text-xs text-muted-foreground tracking-wide">
                  Business Intelligence Research Assistant
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs text-muted-foreground">Sample Data</span>
                <div className="relative">
                  <input
                    type="checkbox"
                    checked={sampleDataOn}
                    onChange={(e) => setSampleDataOn(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-muted rounded-full peer-checked:bg-accent transition-colors duration-200" />
                  <div className="absolute left-0.5 top-0.5 w-4 h-4 bg-foreground rounded-full transition-transform duration-200 peer-checked:translate-x-4" />
                </div>
              </label>
            </div>
          </div>
        </header>

        <div className="flex flex-1 overflow-hidden">
          {/* ─── Sidebar ─────────────────────────────────── */}
          {sidebarOpen && (
            <aside className="w-[280px] flex-shrink-0 border-r border-[hsl(20,18%,12%)] bg-[hsl(20,28%,6%)] flex flex-col overflow-hidden">
              <div className="px-4 pt-4 pb-3">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold font-serif tracking-wide text-foreground">
                    Research History
                  </h2>
                  <button
                    onClick={() => setSidebarOpen(false)}
                    className="p-1 rounded hover:bg-secondary transition-colors duration-200 lg:hidden"
                    aria-label="Close sidebar"
                  >
                    <HiOutlineX className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
                <div className="relative">
                  <HiOutlineSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Filter history..."
                    value={historyFilter}
                    onChange={(e) => setHistoryFilter(e.target.value)}
                    className="w-full bg-input border border-border rounded-lg py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-2 pb-4 space-y-1">
                {filteredHistory.length === 0 ? (
                  <div className="text-center py-8 px-4">
                    <HiOutlineBookOpen className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {historyFilter
                        ? 'No matching reports found.'
                        : 'No reports yet -- generate your first one!'}
                    </p>
                  </div>
                ) : (
                  filteredHistory.map((report) => (
                    <HistoryItem
                      key={report.id}
                      report={report}
                      isActive={currentReport?.id === report.id}
                      onClick={() => handleLoadHistory(report)}
                    />
                  ))
                )}
              </div>
            </aside>
          )}

          {/* ─── Main Content ────────────────────────────── */}
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
              {/* ── Research Input ────────────────────────── */}
              <div className="space-y-4">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Enter your research topic..."
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={loading}
                    className="w-full bg-input border border-border rounded-lg py-4 px-5 pr-14 text-foreground placeholder:text-muted-foreground text-base font-serif tracking-wide focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent transition-all duration-200 disabled:opacity-50"
                  />
                  <HiOutlineSearch className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                </div>
                <button
                  onClick={handleGenerate}
                  disabled={loading || !topic.trim()}
                  className="flex items-center gap-2.5 bg-accent text-accent-foreground hover:bg-accent/90 rounded-lg px-6 py-3 font-medium text-sm tracking-wide transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-md hover:shadow-lg"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-accent-foreground border-t-transparent animate-spin" />
                      <span>Generating...</span>
                    </>
                  ) : (
                    <>
                      <HiOutlineDocumentText className="w-4 h-4" />
                      <span>Generate Report</span>
                    </>
                  )}
                </button>
              </div>

              {/* ── Error State ───────────────────────────── */}
              {error && !loading && (
                <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-5 space-y-3">
                  <p className="text-sm text-destructive font-medium">
                    Report generation failed
                  </p>
                  <p className="text-sm text-foreground/80">{error}</p>
                  <button
                    onClick={handleRetry}
                    className="text-sm text-accent hover:text-accent/80 font-medium underline underline-offset-2 transition-colors"
                  >
                    Retry with the same topic
                  </button>
                </div>
              )}

              {/* ── Loading State ─────────────────────────── */}
              {loading && <LoadingState />}

              {/* ── Report Display ─────────────────────────── */}
              {!loading && currentReport && (
                <div ref={reportAreaRef} className="space-y-6">
                  {/* Report header bar */}
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-serif font-bold tracking-wide text-foreground">
                      {currentReport.topic || 'Research Report'}
                    </h2>
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-secondary hover:bg-secondary/80 text-foreground transition-all duration-200"
                      title="Copy report to clipboard"
                    >
                      {copied ? (
                        <>
                          <HiOutlineCheck className="w-4 h-4 text-accent" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <HiOutlineClipboardCopy className="w-4 h-4" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Raw text fallback */}
                  {currentReport.raw_text && !currentReport.executive_summary && (
                    <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                      <div className="text-sm leading-relaxed text-foreground/90">
                        {renderMarkdown(currentReport.raw_text)}
                      </div>
                    </div>
                  )}

                  {/* Executive Summary */}
                  {currentReport.executive_summary && (
                    <div className="bg-card border border-border border-l-4 border-l-accent rounded-lg p-6 shadow-md">
                      <h3 className="text-sm font-semibold font-serif tracking-wide text-accent mb-3 uppercase">
                        Executive Summary
                      </h3>
                      <div className="text-sm leading-relaxed text-foreground/90">
                        {renderMarkdown(currentReport.executive_summary)}
                      </div>
                    </div>
                  )}

                  {/* Sections */}
                  {Array.isArray(currentReport.sections) && currentReport.sections.length > 0 && (
                    <div className="space-y-3">
                      {currentReport.sections.map((section, idx) => (
                        <ReportSectionCard
                          key={idx}
                          section={section}
                          index={idx}
                          defaultExpanded={true}
                        />
                      ))}
                    </div>
                  )}

                  {/* Key Takeaways */}
                  {Array.isArray(currentReport.key_takeaways) && currentReport.key_takeaways.length > 0 && (
                    <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                      <div className="flex items-center gap-2 mb-4">
                        <HiOutlineLightBulb className="w-5 h-5 text-accent" />
                        <h3 className="text-sm font-semibold font-serif tracking-wide text-accent uppercase">
                          Key Takeaways
                        </h3>
                      </div>
                      <ol className="space-y-3">
                        {currentReport.key_takeaways.map((takeaway, idx) => (
                          <li key={idx} className="flex items-start gap-3">
                            <span className="flex items-center justify-center w-6 h-6 rounded-full bg-accent/15 text-accent text-xs font-bold flex-shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span className="text-sm leading-relaxed text-foreground/90">
                              {formatInline(takeaway || '')}
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {/* Citations */}
                  {Array.isArray(currentReport.citations) && currentReport.citations.length > 0 && (
                    <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                      <h3 className="text-sm font-semibold font-serif tracking-wide text-accent mb-4 uppercase">
                        Citations
                      </h3>
                      <div className="space-y-3">
                        {currentReport.citations.map((citation, idx) => (
                          <a
                            key={idx}
                            href={citation.url || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2.5 group px-3 py-2 rounded-lg hover:bg-secondary/60 transition-colors duration-200"
                          >
                            <HiOutlineExternalLink className="w-4 h-4 text-accent flex-shrink-0 group-hover:text-accent/80" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground group-hover:text-accent truncate">
                                {citation.title || 'Source'}
                              </p>
                              <p className="text-xs text-muted-foreground font-mono truncate mt-0.5">
                                {citation.url || ''}
                              </p>
                            </div>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── Empty State ────────────────────────────── */}
              {!loading && !currentReport && !error && (
                <div className="flex flex-col items-center justify-center py-24 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-5">
                    <HiOutlineBookOpen className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <p className="text-base font-serif tracking-wide text-muted-foreground mb-2">
                    Enter a topic above to generate your first intelligence report.
                  </p>
                  <p className="text-xs text-muted-foreground/70 max-w-md leading-relaxed">
                    ResearchIQ uses AI-powered research agents to gather, analyze, and synthesize business intelligence on any topic you provide.
                  </p>
                </div>
              )}

              {/* ── Agent Info Section ─────────────────────── */}
              <div className="border-t border-border pt-6 mt-8">
                <div className="bg-card border border-border rounded-lg p-5 shadow-sm">
                  <h4 className="text-xs font-semibold font-serif tracking-widest text-muted-foreground uppercase mb-3">
                    Powered by AI Agents
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {AGENTS.map((agent) => (
                      <div key={agent.id} className="flex items-start gap-2.5">
                        <div className="relative mt-1">
                          <div className={`w-2 h-2 rounded-full ${activeAgentId === agent.id ? 'bg-accent animate-pulse' : 'bg-muted-foreground/40'}`} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground truncate">
                            {agent.name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {agent.role}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
