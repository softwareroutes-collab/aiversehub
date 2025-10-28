'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { useRouter } from 'next/navigation'
import { 
  Search, RefreshCw, Download, Check, X, Clock, 
  Sparkles, Calendar, Play, Pause, Settings 
} from 'lucide-react'

interface DiscoveredTool {
  name: string
  description: string
  website_url: string
  logo_url?: string
  features: string[]
  pricing: any
  category: string
  source: string
}

interface CronJob {
  id: number
  job_name: string
  schedule: string
  status: string
  last_run: string
  next_run: string
}

export default function AIToolDiscoveryPage() {
  const [loading, setLoading] = useState(true)
  const [discovering, setDiscovering] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [categories, setCategories] = useState<any[]>([])
  const [discoveredTools, setDiscoveredTools] = useState<DiscoveredTool[]>([])
  const [selectedTools, setSelectedTools] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const [cronJobs, setCronJobs] = useState<CronJob[]>([])
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    checkAdmin()
    loadCategories()
    loadCronJobs()
  }, [])

  async function checkAdmin() {
    const sessionToken = localStorage.getItem('admin_session')
    if (!sessionToken) {
      router.push('/admin/login')
      return
    }

    try {
      const { data, error } = await supabase.rpc('verify_admin_session', {
        p_session_token: sessionToken
      })

      if (error || !data || data.length === 0) {
        localStorage.clear()
        router.push('/admin/login')
        return
      }

      setLoading(false)
    } catch (err) {
      localStorage.clear()
      router.push('/admin/login')
    }
  }

  async function loadCategories() {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .order('name')
    
    if (data) setCategories(data)
  }

  async function loadCronJobs() {
    // Load existing cron jobs from Supabase
    try {
      const jobs = await fetch('/api/admin/cron-jobs').then(r => r.json())
      if (jobs.data) setCronJobs(jobs.data)
    } catch (err) {
      console.error('Error loading cron jobs:', err)
    }
  }

  async function runDiscovery() {
    if (selectedCategory === 'all') {
      alert('Please select a specific category')
      return
    }

    setDiscovering(true)
    setDiscoveredTools([])

    try {
      // Call edge function for AI-powered tool discovery
      const response = await fetch(
        `https://kxcfdfsdpribtjlyupmf.supabase.co/functions/v1/discover-ai-tools`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('admin_session')}`
          },
          body: JSON.stringify({
            category_slug: selectedCategory
          })
        }
      )

      const result = await response.json()
      
      if (result.data && result.data.tools) {
        setDiscoveredTools(result.data.tools)
      } else {
        alert('No new tools discovered')
      }
    } catch (err: any) {
      console.error('Discovery error:', err)
      alert('Error during discovery: ' + err.message)
    } finally {
      setDiscovering(false)
    }
  }

  function toggleToolSelection(index: number) {
    const newSelected = new Set(selectedTools)
    if (newSelected.has(index)) {
      newSelected.delete(index)
    } else {
      newSelected.add(index)
    }
    setSelectedTools(newSelected)
  }

  function selectAll() {
    if (selectedTools.size === discoveredTools.length) {
      setSelectedTools(new Set())
    } else {
      setSelectedTools(new Set(discoveredTools.map((_, i) => i)))
    }
  }

  async function importSelectedTools() {
    if (selectedTools.size === 0) {
      alert('Please select at least one tool to import')
      return
    }

    setImporting(true)

    try {
      const toolsToImport = Array.from(selectedTools).map(index => discoveredTools[index])
      
      // Find category ID
      const category = categories.find(c => c.slug === selectedCategory)
      if (!category) {
        alert('Category not found')
        setImporting(false)
        return
      }

      // Insert tools into database
      for (const tool of toolsToImport) {
        const slug = tool.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
        
        await supabase.from('tools').insert({
          name: tool.name,
          slug: slug,
          description: tool.description,
          website_url: tool.website_url,
          logo_url: tool.logo_url || null,
          category_id: category.id,
          pricing: tool.pricing,
          tags: tool.features,
          status: 'pending', // Require admin approval
          source: tool.source || 'AI Discovery'
        })
      }

      alert(`Successfully imported ${toolsToImport.length} tools for review`)
      setSelectedTools(new Set())
      setDiscoveredTools([])
      
    } catch (err: any) {
      console.error('Import error:', err)
      alert('Error importing tools: ' + err.message)
    } finally {
      setImporting(false)
    }
  }

  async function toggleCronJob(jobId: number, currentStatus: string) {
    // Toggle cron job status
    try {
      const newStatus = currentStatus === 'active' ? 'paused' : 'active'
      await fetch(`/api/admin/cron-jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      })
      loadCronJobs()
    } catch (err) {
      console.error('Error toggling cron job:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white">
        <div className="container mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold mb-1">AI Tool Discovery</h1>
              <p className="text-purple-100">Automated discovery and import of new AI tools</p>
            </div>
            <a
              href="/admin"
              className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition"
            >
              ← Back to Admin
            </a>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {/* Cron Jobs Management */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-6 w-6 text-purple-600" />
              <h2 className="text-xl font-bold">Scheduled Discovery Jobs</h2>
            </div>
            <button
              onClick={loadCronJobs}
              className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition flex items-center gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>

          {cronJobs.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p>No scheduled jobs found</p>
              <p className="text-sm mt-1">Configure cron jobs in Supabase dashboard</p>
            </div>
          ) : (
            <div className="space-y-3">
              {cronJobs.map((job) => (
                <div
                  key={job.id}
                  className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                >
                  <div className="flex-1">
                    <h3 className="font-semibold">{job.job_name}</h3>
                    <p className="text-sm text-gray-600">Schedule: {job.schedule}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Last run: {job.last_run} | Next run: {job.next_run}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleCronJob(job.id, job.status)}
                    className={`px-4 py-2 rounded-lg flex items-center gap-2 transition ${
                      job.status === 'active'
                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {job.status === 'active' ? (
                      <>
                        <Pause className="h-4 w-4" />
                        Active
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        Paused
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Manual Discovery */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="h-6 w-6 text-purple-600" />
            <h2 className="text-xl font-bold">Manual Discovery</h2>
          </div>

          <div className="flex gap-4 mb-4">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-600"
            >
              <option value="all">Select a category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>

            <button
              onClick={runDiscovery}
              disabled={discovering || selectedCategory === 'all'}
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg font-semibold hover:from-purple-700 hover:to-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {discovering ? (
                <>
                  <RefreshCw className="h-5 w-5 animate-spin" />
                  Discovering...
                </>
              ) : (
                <>
                  <Search className="h-5 w-5" />
                  Run Discovery
                </>
              )}
            </button>
          </div>

          {discovering && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-blue-700">
                <RefreshCw className="h-5 w-5 animate-spin" />
                <span>Searching the web for new AI tools in this category...</span>
              </div>
            </div>
          )}
        </div>

        {/* Discovered Tools */}
        {discoveredTools.length > 0 && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Download className="h-6 w-6 text-purple-600" />
                <h2 className="text-xl font-bold">
                  Discovered Tools ({discoveredTools.length})
                </h2>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={selectAll}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg transition"
                >
                  {selectedTools.size === discoveredTools.length ? 'Deselect All' : 'Select All'}
                </button>
                <button
                  onClick={importSelectedTools}
                  disabled={importing || selectedTools.size === 0}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {importing ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Importing...
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      Import Selected ({selectedTools.size})
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {discoveredTools.map((tool, index) => (
                <div
                  key={index}
                  className={`p-4 border-2 rounded-lg cursor-pointer transition ${
                    selectedTools.has(index)
                      ? 'border-purple-600 bg-purple-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => toggleToolSelection(index)}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 mt-1">
                      <div className={`w-6 h-6 rounded border-2 flex items-center justify-center ${
                        selectedTools.has(index)
                          ? 'bg-purple-600 border-purple-600'
                          : 'border-gray-300'
                      }`}>
                        {selectedTools.has(index) && <Check className="h-4 w-4 text-white" />}
                      </div>
                    </div>

                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-lg">{tool.name}</h3>
                          <p className="text-gray-600 text-sm mt-1">{tool.description}</p>
                          <a
                            href={tool.website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline text-sm mt-1 inline-block"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {tool.website_url}
                          </a>
                        </div>
                        {tool.logo_url && (
                          <img src={tool.logo_url} alt={tool.name} className="w-12 h-12 rounded" />
                        )}
                      </div>

                      {tool.features && tool.features.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {tool.features.slice(0, 3).map((feature, i) => (
                            <span
                              key={i}
                              className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded"
                            >
                              {feature}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-2 flex items-center gap-4 text-xs text-gray-500">
                        <span>Category: {tool.category}</span>
                        <span>Source: {tool.source}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!discovering && discoveredTools.length === 0 && selectedCategory !== 'all' && (
          <div className="bg-gray-100 rounded-lg p-12 text-center">
            <Search className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 text-lg">No tools discovered yet</p>
            <p className="text-gray-500 text-sm mt-2">
              Click "Run Discovery" to search for new AI tools
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
