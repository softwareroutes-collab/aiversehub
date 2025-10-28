'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Heart, ExternalLink, Trash2 } from 'lucide-react'
import { formatNumber } from '@/lib/utils'

interface Favorite {
  id: string
  tool_id: string
  created_at: string
  tools: {
    id: string
    name: string
    slug: string
    description: string
    logo_url: string | null
    tags: string[]
    view_count: number
    website_url: string | null
  }
}

export default function FavoritesPage() {
  const [favorites, setFavorites] = useState<Favorite[]>([])
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadFavorites()
  }, [])

  async function loadFavorites() {
    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      router.push('/login')
      return
    }

    setUser(user)

    const { data, error } = await supabase
      .from('favorites')
      .select(`
        id,
        tool_id,
        created_at,
        tools:tool_id (
          id,
          name,
          slug,
          description,
          logo_url,
          tags,
          view_count,
          website_url
        )
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })

    if (data) {
      setFavorites(data as any)
    }
    setLoading(false)
  }

  async function removeFavorite(favoriteId: string) {
    if (!confirm('Remove this tool from favorites?')) return

    await supabase
      .from('favorites')
      .delete()
      .eq('id', favoriteId)

    setFavorites(favorites.filter(f => f.id !== favoriteId))
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <Link href="/dashboard" className="text-blue-600 hover:text-blue-700 mb-4 inline-block">
            ← Back to Dashboard
          </Link>
          <h1 className="text-4xl font-bold mb-2">My Favorites</h1>
          <p className="text-gray-600">Tools you've saved for later</p>
        </div>

        {favorites.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <Heart className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h2 className="text-2xl font-semibold mb-2">No favorites yet</h2>
            <p className="text-gray-600 mb-6">
              Start exploring and save your favorite AI tools
            </p>
            <Link
              href="/tools"
              className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition"
            >
              Browse Tools
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {favorites.map((favorite) => {
              const tool = favorite.tools as any
              if (!tool) return null

              return (
                <div key={favorite.id} className="bg-white rounded-lg shadow hover:shadow-lg transition">
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-start space-x-4 flex-1">
                        <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-white font-bold text-2xl flex-shrink-0">
                          {tool.logo_url ? (
                            <img src={tool.logo_url} alt={tool.name} className="w-full h-full object-cover rounded-lg" />
                          ) : (
                            tool.name.charAt(0)
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link href={`/tools/${tool.slug}`} className="hover:text-blue-600">
                            <h3 className="font-semibold text-lg truncate">{tool.name}</h3>
                          </Link>
                          <p className="text-sm text-gray-500">{formatNumber(tool.view_count)} views</p>
                        </div>
                      </div>
                      <button
                        onClick={() => removeFavorite(favorite.id)}
                        className="text-red-600 hover:text-red-700 p-2"
                        title="Remove from favorites"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>

                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                      {tool.description}
                    </p>

                    <div className="flex flex-wrap gap-2 mb-4">
                      {tool.tags.slice(0, 3).map((tag: string) => (
                        <span key={tag} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="flex space-x-2">
                      <Link
                        href={`/tools/${tool.slug}`}
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-center text-sm font-semibold"
                      >
                        View Details
                      </Link>
                      {tool.website_url && (
                        <a
                          href={tool.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                          title="Visit website"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
