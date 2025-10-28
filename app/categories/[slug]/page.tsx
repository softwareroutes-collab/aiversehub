'use client'

import { useState, useEffect, Suspense } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { Search, Filter, Eye, MousePointerClick, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase-client'
import { formatNumber } from '@/lib/utils'

interface Tool {
  id: string
  name: string
  slug: string
  description: string
  logo_url: string | null
  tags: string[]
  view_count: number
  click_count: number
  is_sponsored: boolean
  category_id: string
  pricing_model: string | null
  website_url: string | null
}

interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
}

function CategoryPageContent() {
  const params = useParams()
  const searchParams = useSearchParams()
  const categorySlug = params.slug as string
  
  const [category, setCategory] = useState<Category | null>(null)
  const [tools, setTools] = useState<Tool[]>([])
  const [filteredTools, setFilteredTools] = useState<Tool[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '')
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'popular')
  const supabase = createClient()

  useEffect(() => {
    loadCategoryAndTools()
  }, [categorySlug])

  useEffect(() => {
    filterAndSortTools()
  }, [tools, searchQuery, sortBy])

  async function loadCategoryAndTools() {
    setLoading(true)
    try {
      // Load category info
      const { data: categoryData, error: categoryError } = await supabase
        .from('categories')
        .select('*')
        .eq('slug', categorySlug)
        .single()

      if (categoryError) throw categoryError
      if (!categoryData) {
        console.error('Category not found')
        return
      }

      setCategory(categoryData)

      // Load tools for this category
      const { data: toolsData, error: toolsError } = await supabase
        .from('tools')
        .select('*')
        .eq('category_id', categoryData.id)
        .eq('status', 'approved')

      if (toolsError) throw toolsError
      setTools(toolsData || [])

    } catch (error) {
      console.error('Error loading category:', error)
    } finally {
      setLoading(false)
    }
  }

  function filterAndSortTools() {
    let filtered = [...tools]

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(tool =>
        tool.name.toLowerCase().includes(query) ||
        tool.description.toLowerCase().includes(query) ||
        tool.tags.some(tag => tag.toLowerCase().includes(query))
      )
    }

    // Sort
    switch (sortBy) {
      case 'popular':
        filtered.sort((a, b) => b.view_count - a.view_count)
        break
      case 'new':
        filtered.sort((a, b) => new Date(b.id).getTime() - new Date(a.id).getTime())
        break
      case 'clicks':
        filtered.sort((a, b) => b.click_count - a.click_count)
        break
      case 'name':
        filtered.sort((a, b) => a.name.localeCompare(b.name))
        break
    }

    setFilteredTools(filtered)
  }

  function ToolCard({ tool }: { tool: Tool }) {
    return (
      <Link href={`/tools/${tool.slug}`} className="block">
        <div className="bg-white border rounded-lg p-6 hover:shadow-lg transition-all hover:border-blue-300 h-full">
          {tool.is_sponsored && (
            <span className="inline-block px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-semibold rounded mb-3">
              SPONSORED
            </span>
          )}
          <div className="flex items-start space-x-4">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold text-2xl flex-shrink-0">
              {tool.logo_url ? (
                <img src={tool.logo_url} alt={tool.name} className="w-full h-full object-cover rounded-lg" />
              ) : (
                tool.name.charAt(0)
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg text-gray-900 mb-1">{tool.name}</h3>
              <p className="text-gray-600 text-sm line-clamp-2 mb-3">{tool.description}</p>
              
              {tool.pricing_model && (
                <span className="inline-block px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded mb-2">
                  {tool.pricing_model}
                </span>
              )}

              <div className="flex flex-wrap gap-2 mb-3">
                {tool.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flex items-center space-x-4 text-xs text-gray-500">
                <span className="flex items-center">
                  <Eye className="h-3 w-3 mr-1" />
                  {formatNumber(tool.view_count)}
                </span>
                <span className="flex items-center">
                  <MousePointerClick className="h-3 w-3 mr-1" />
                  {formatNumber(tool.click_count)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Link>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading category...</p>
        </div>
      </div>
    )
  }

  if (!category) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Category Not Found</h2>
          <p className="text-gray-600 mb-6">The category you're looking for doesn't exist.</p>
          <Link href="/" className="text-blue-600 hover:text-blue-700 font-medium">
            ← Back to Home
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white py-12">
        <div className="container mx-auto px-4">
          <Link href="/" className="inline-flex items-center text-white/80 hover:text-white mb-4">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Link>
          
          <div className="flex items-center space-x-4 mb-4">
            <div className="text-5xl">{category.icon || '🤖'}</div>
            <div>
              <h1 className="text-4xl font-bold mb-2">{category.name}</h1>
              {category.description && (
                <p className="text-blue-100 text-lg">{category.description}</p>
              )}
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4 mt-6">
            <div className="flex items-center justify-between text-white">
              <span className="font-medium">{filteredTools.length} tools found</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="container mx-auto px-4 py-8">
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            {/* Sort */}
            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent appearance-none bg-white"
              >
                <option value="popular">Most Popular</option>
                <option value="new">Newest First</option>
                <option value="clicks">Most Clicks</option>
                <option value="name">Name (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tools Grid */}
        {filteredTools.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🔍</div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">No tools found</h3>
            <p className="text-gray-600">
              {searchQuery 
                ? "Try adjusting your search query" 
                : "No tools available in this category yet"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default function CategoryPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <CategoryPageContent />
    </Suspense>
  )
}
