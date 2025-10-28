'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Package, Settings, Activity, Users, Database, BarChart3, Sparkles } from 'lucide-react'

export default function AdminPage() {
  const [adminEmail, setAdminEmail] = useState<string | null>(null)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)
  const [stats, setStats] = useState({
    totalTools: 0,
    pendingTools: 0,
    totalUsers: 0,
    totalCategories: 0
  })
  const [loading, setLoading] = useState(true)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    checkAdmin()
  }, [])

  async function checkAdmin() {
    // Check for admin session
    const sessionToken = localStorage.getItem('admin_session')
    const mustChangePwd = localStorage.getItem('admin_must_change_pwd')

    if (!sessionToken) {
      router.push('/admin/login')
      return
    }

    // If must change password, redirect
    if (mustChangePwd === 'true') {
      router.push('/admin/change-password')
      return
    }

    try {
      // Verify session
      const { data, error } = await supabase.rpc('verify_admin_session', {
        p_session_token: sessionToken
      })

      if (error) throw error

      if (!data || data.length === 0) {
        localStorage.clear()
        router.push('/admin/login')
        return
      }

      const adminData = data[0]
      setAdminEmail(adminData.email)
      setIsSuperAdmin(adminData.is_super_admin)
      
      await loadStats()
      setLoading(false)
    } catch (err) {
      console.error('Session verification error:', err)
      localStorage.clear()
      router.push('/admin/login')
    }
  }

  async function loadStats() {
    // Total tools
    const { count: toolCount } = await supabase
      .from('tools')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'approved')

    // Pending tools
    const { count: pendingCount } = await supabase
      .from('tools')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending')

    // Total categories
    const { count: categoryCount } = await supabase
      .from('categories')
      .select('*', { count: 'exact', head: true })

    // Total users
    const { count: userCount } = await supabase
      .from('user_profiles')
      .select('*', { count: 'exact', head: true })

    setStats({
      totalTools: toolCount || 0,
      pendingTools: pendingCount || 0,
      totalUsers: userCount || 0,
      totalCategories: categoryCount || 0
    })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 min-h-screen">
      <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white">
        <div className="container mx-auto px-4 py-8">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-4xl font-bold mb-2">Admin Panel</h1>
              <p className="text-purple-100">Manage your AI Tools Directory</p>
              {adminEmail && (
                <p className="text-sm text-purple-200 mt-1">Logged in as: {adminEmail}</p>
              )}
            </div>
            <div className="flex gap-3">
              <Link
                href="/admin/change-password"
                className="px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition"
              >
                Change Password
              </Link>
              <button
                onClick={() => {
                  localStorage.clear()
                  router.push('/admin/login')
                }}
                className="px-4 py-2 bg-white text-purple-600 rounded-lg hover:bg-gray-100 transition"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Total Tools</p>
                <p className="text-3xl font-bold">{stats.totalTools}</p>
              </div>
              <Package className="h-12 w-12 text-blue-600" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Pending Approval</p>
                <p className="text-3xl font-bold text-orange-600">{stats.pendingTools}</p>
              </div>
              <Activity className="h-12 w-12 text-orange-600" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Total Users</p>
                <p className="text-3xl font-bold">{stats.totalUsers}</p>
              </div>
              <Users className="h-12 w-12 text-green-600" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm">Categories</p>
                <p className="text-3xl font-bold">{stats.totalCategories}</p>
              </div>
              <Database className="h-12 w-12 text-purple-600" />
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Link
            href="/admin/tools"
            className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition group"
          >
            <Package className="h-10 w-10 text-blue-600 mb-4 group-hover:scale-110 transition" />
            <h3 className="font-semibold text-xl mb-2">Manage Tools</h3>
            <p className="text-gray-600">Add, edit, approve, or delete AI tools</p>
            {stats.pendingTools > 0 && (
              <span className="inline-block mt-3 px-3 py-1 bg-orange-100 text-orange-800 text-sm font-semibold rounded-full">
                {stats.pendingTools} pending
              </span>
            )}
          </Link>

          <Link
            href="/admin/discovery"
            className="bg-gradient-to-br from-indigo-600 to-purple-600 text-white rounded-lg shadow p-6 hover:shadow-lg transition group"
          >
            <Sparkles className="h-10 w-10 mb-4 group-hover:scale-110 transition" />
            <h3 className="font-semibold text-xl mb-2">AI Tool Discovery</h3>
            <p className="text-indigo-100">Automated tool search & import</p>
          </Link>

          <Link
            href="/admin/openrouter"
            className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition group"
          >
            <Settings className="h-10 w-10 text-purple-600 mb-4 group-hover:scale-110 transition" />
            <h3 className="font-semibold text-xl mb-2">OpenRouter Settings</h3>
            <p className="text-gray-600">Configure AI API keys and model settings</p>
          </Link>

          <Link
            href="/admin/scraping"
            className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition group"
          >
            <Activity className="h-10 w-10 text-green-600 mb-4 group-hover:scale-110 transition" />
            <h3 className="font-semibold text-xl mb-2">Scraping Control</h3>
            <p className="text-gray-600">Manage automated tool discovery</p>
          </Link>

          <Link
            href="/admin/analytics"
            className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition group"
          >
            <BarChart3 className="h-10 w-10 text-indigo-600 mb-4 group-hover:scale-110 transition" />
            <h3 className="font-semibold text-xl mb-2">Analytics</h3>
            <p className="text-gray-600">View platform analytics and insights</p>
          </Link>

          <Link
            href="/dashboard"
            className="bg-white rounded-lg shadow p-6 hover:shadow-lg transition group"
          >
            <Users className="h-10 w-10 text-cyan-600 mb-4 group-hover:scale-110 transition" />
            <h3 className="font-semibold text-xl mb-2">User Dashboard</h3>
            <p className="text-gray-600">Switch to user view</p>
          </Link>

          <div className="bg-gradient-to-br from-purple-600 to-pink-600 rounded-lg shadow p-6 text-white">
            <Database className="h-10 w-10 mb-4" />
            <h3 className="font-semibold text-xl mb-2">Database Status</h3>
            <p className="text-purple-100">All systems operational</p>
            <a
              href="https://app.supabase.com/project/kxcfdfsdpribtjlyupmf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-3 px-4 py-2 bg-white text-purple-600 rounded-lg text-sm font-semibold hover:bg-gray-100 transition"
            >
              Open Supabase
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}
