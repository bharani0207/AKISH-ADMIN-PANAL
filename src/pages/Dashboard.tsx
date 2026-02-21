import { useState } from 'react'
import { supabase } from '../lib/supabase'
import CertificatesPage from './CertificatesPage.tsx'
import ProjectsPage from './ProjectsPage.tsx'
import SkillsPage from './SkillsPage.tsx'
import ProfilePhotoPage from './ProfilePhotoPage.tsx'

interface DashboardProps {
  onLogout: () => void
}

type TabType = 'profile' | 'certificates' | 'projects' | 'skills'
type HealthStatus = 'idle' | 'running' | 'ok' | 'error'

interface HealthResult {
  key: 'certificates' | 'projects' | 'skills_languages' | 'skills_technologies'
  label: string
  status: HealthStatus
  message: string
}

export default function Dashboard({ onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<TabType>('profile')
  const [isChecking, setIsChecking] = useState(false)
  const [healthResults, setHealthResults] = useState<HealthResult[]>([
    { key: 'certificates', label: 'Certificates', status: 'idle', message: 'Not checked yet' },
    { key: 'projects', label: 'Projects', status: 'idle', message: 'Not checked yet' },
    { key: 'skills_languages', label: 'Skills (Languages)', status: 'idle', message: 'Not checked yet' },
    { key: 'skills_technologies', label: 'Skills (Technologies)', status: 'idle', message: 'Not checked yet' },
  ])

  const tabs: { id: TabType; label: string }[] = [
    { id: 'profile', label: '🧑 Profile' },
    { id: 'certificates', label: '🎓 Certificates' },
    { id: 'projects', label: '🚀 Projects' },
    { id: 'skills', label: '💡 Skills' },
  ]

  const updateHealth = (
    key: HealthResult['key'],
    status: HealthStatus,
    message: string,
  ) => {
    setHealthResults((prev) =>
      prev.map((item) => (item.key === key ? { ...item, status, message } : item)),
    )
  }

  const runHealthCheck = async () => {
    setIsChecking(true)
    setHealthResults((prev) => prev.map((item) => ({ ...item, status: 'running', message: 'Running checks...' })))

    const checks: {
      key: HealthResult['key']
      table: 'certificates' | 'projects' | 'skills_languages' | 'skills_technologies'
      updateField: string
      insertPayload: Record<string, unknown>
      updatePayload: Record<string, unknown>
    }[] = [
      {
        key: 'certificates',
        table: 'certificates',
        updateField: 'title',
        insertPayload: {
          title: 'Health Check Certificate',
          issuer: 'System',
          date: '2026',
          certificate_url: 'https://example.com/health-check',
          icon: '✅',
          color: 'from-blue-500 to-cyan-500',
        },
        updatePayload: { title: 'Health Check Certificate Updated' },
      },
      {
        key: 'projects',
        table: 'projects',
        updateField: 'title',
        insertPayload: {
          title: 'Health Check Project',
          description: 'Temporary record for CRUD diagnostics',
          tags: ['health', 'check'],
          project_url: 'https://example.com/health-check',
          icon: '✅',
          color: 'from-purple-500 to-pink-500',
        },
        updatePayload: { title: 'Health Check Project Updated' },
      },
      {
        key: 'skills_languages',
        table: 'skills_languages',
        updateField: 'name',
        insertPayload: {
          name: 'Health Check Language',
          level: 'Intermediate',
        },
        updatePayload: { name: 'Health Check Language Updated' },
      },
      {
        key: 'skills_technologies',
        table: 'skills_technologies',
        updateField: 'name',
        insertPayload: {
          name: 'Health Check Technology',
          level: 'Intermediate',
        },
        updatePayload: { name: 'Health Check Technology Updated' },
      },
    ]

    for (const check of checks) {
      try {
        const { error: readError } = await supabase.from(check.table).select('id').limit(1)
        if (readError) throw new Error(`Read failed: ${readError.message}`)

        const { data: insertedData, error: insertError } = await supabase
          .from(check.table)
          .insert([check.insertPayload])
          .select('id')
          .single()

        if (insertError || !insertedData?.id) {
          throw new Error(`Insert failed: ${insertError?.message || 'No inserted id returned'}`)
        }

        const { error: updateError } = await supabase
          .from(check.table)
          .update(check.updatePayload)
          .eq('id', insertedData.id)

        if (updateError) {
          await supabase.from(check.table).delete().eq('id', insertedData.id)
          throw new Error(`Update failed: ${updateError.message}`)
        }

        const { error: deleteError } = await supabase
          .from(check.table)
          .delete()
          .eq('id', insertedData.id)

        if (deleteError) throw new Error(`Delete failed: ${deleteError.message}`)

        updateHealth(check.key, 'ok', 'Read, insert, update and delete are working')
      } catch (error) {
        updateHealth(
          check.key,
          'error',
          error instanceof Error ? error.message : 'Unknown check failure',
        )
      }
    }

    setIsChecking(false)
  }

  const statusStyles: Record<HealthStatus, { bg: string; color: string; border: string; label: string }> = {
    idle: { bg: '#f8fafc', color: '#475569', border: '#cbd5e1', label: 'Idle' },
    running: { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe', label: 'Running' },
    ok: { bg: '#ecfdf5', color: '#166534', border: '#bbf7d0', label: 'Healthy' },
    error: { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', label: 'Failed' },
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-topbar-inner">
          <div>
            <h1 className="admin-title">Portfolio Admin</h1>
            <p className="admin-subtitle">Manage certificates, projects and skills</p>
          </div>
          <button onClick={onLogout} className="btn btn-danger">
            Logout
          </button>
        </div>
      </header>

      <div className="admin-tabs">
        <div className="admin-tabs-inner">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <main className="admin-content">
        <section className="panel" style={{ marginBottom: '1rem' }}>
          <div className="panel-body stack">
            <div className="panel-header" style={{ padding: 0 }}>
              <h2 className="panel-title" style={{ fontSize: '1.1rem' }}>CRUD Health Check</h2>
              <button onClick={runHealthCheck} disabled={isChecking} className="btn btn-primary">
                {isChecking ? 'Running...' : 'Run Check'}
              </button>
            </div>

            <div className="stack">
              {healthResults.map((result) => {
                const style = statusStyles[result.status]
                return (
                  <div
                    key={result.key}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: '10px',
                      padding: '0.7rem 0.8rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '0.8rem',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <p className="record-title">{result.label}</p>
                      <p className="record-meta">{result.message}</p>
                    </div>
                    <span
                      style={{
                        background: style.bg,
                        color: style.color,
                        border: `1px solid ${style.border}`,
                        borderRadius: '999px',
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        padding: '0.2rem 0.55rem',
                      }}
                    >
                      {style.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {activeTab === 'certificates' && <CertificatesPage />}
        {activeTab === 'projects' && <ProjectsPage />}
        {activeTab === 'skills' && <SkillsPage />}
        {activeTab === 'profile' && <ProfilePhotoPage />}
      </main>
    </div>
  )
}
