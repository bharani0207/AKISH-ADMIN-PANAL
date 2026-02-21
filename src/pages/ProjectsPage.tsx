import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Project } from '../types'

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message?: unknown }).message || fallback)
  }
  return fallback
}

const isMissingPhotoColumnError = (error: unknown) => {
  const message = getErrorMessage(error, '').toLowerCase()
  return message.includes('photo_url') && message.includes('column')
}

export default function ProjectsPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    tags: '',
    project_url: '',
    photo_url: '',
    icon: '🚀',
    color: 'from-purple-500 to-pink-500',
  })

  // Fetch projects
  const { data: projects = [], isLoading, error: loadError } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data as Project[]
    },
  })

  // Add/Update mutation
  const { mutate: saveProject, isPending: isSaving } = useMutation({
    mutationFn: async (formValues: typeof formData) => {
      const tagsArray = formValues.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter((tag) => tag)

      const payload = {
        title: formValues.title,
        description: formValues.description,
        tags: tagsArray,
        project_url: formValues.project_url,
        photo_url: formValues.photo_url,
        icon: formValues.icon,
        color: formValues.color,
      }

      const payloadWithoutPhoto = {
        title: formValues.title,
        description: formValues.description,
        tags: tagsArray,
        project_url: formValues.project_url,
        icon: formValues.icon,
        color: formValues.color,
      }

      if (editingId) {
        const { error } = await supabase
          .from('projects')
          .update(payload)
          .eq('id', editingId)

        if (error) {
          if (isMissingPhotoColumnError(error)) {
            const { error: retryError } = await supabase
              .from('projects')
              .update(payloadWithoutPhoto)
              .eq('id', editingId)
            if (retryError) throw retryError
            return
          }
          throw error
        }
      } else {
        const { error } = await supabase.from('projects').insert([payload])

        if (error) {
          if (isMissingPhotoColumnError(error)) {
            const { error: retryError } = await supabase.from('projects').insert([payloadWithoutPhoto])
            if (retryError) throw retryError
            return
          }
          throw error
        }
      }
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess(editingId ? 'Project updated successfully.' : 'Project added successfully.')
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      resetForm()
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to save project.')
      setActionSuccess('')
      setActionError(message)
    },
  })

  // Delete mutation
  const { mutate: deleteProject, isPending: isDeleting } = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('projects').delete().eq('id', id)

      if (error) throw error
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess('Project deleted successfully.')
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to delete project.')
      setActionSuccess('')
      setActionError(message)
    },
  })

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      tags: '',
      project_url: '',
      photo_url: '',
      icon: '🚀',
      color: 'from-purple-500 to-pink-500',
    })
    setEditingId(null)
    setShowForm(false)
    setActionError('')
  }

  const handleEdit = (project: Project) => {
    setActionError('')
    setActionSuccess('')
    setFormData({
      title: project.title,
      description: project.description,
      tags: project.tags.join(', '),
      project_url: project.project_url,
      photo_url: project.photo_url || '',
      icon: project.icon,
      color: project.color,
    })
    setEditingId(project.id)
    setShowForm(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setActionError('')
    setActionSuccess('')
    saveProject(formData)
  }

  useEffect(() => {
    if (!actionSuccess) return

    const timer = setTimeout(() => {
      setActionSuccess('')
    }, 2500)

    return () => clearTimeout(timer)
  }, [actionSuccess])

  return (
    <section className="stack">
      <div className="panel-header" style={{ padding: 0 }}>
        <h2 className="panel-title">Projects</h2>
        <button onClick={() => {
          setActionError('')
          setActionSuccess('')
          setShowForm(!showForm)
        }} className="btn btn-primary">
          {showForm ? 'Cancel' : '+ Add Project'}
        </button>
      </div>

      {actionSuccess && <div className="success-box">{actionSuccess}</div>}

      {(actionError || loadError) && (
        <div className="error-box">
          {actionError || (loadError instanceof Error ? loadError.message : 'Failed to load projects.')}
        </div>
      )}

      {showForm && (
        <div className="panel">
          <div className="panel-body stack">
            <h3 className="record-title">{editingId ? 'Edit Project' : 'Add New Project'}</h3>
            <form onSubmit={handleSubmit} className="grid-2">
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Project title"
                  required
                  className="input"
                />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Project description"
                  required
                  rows={3}
                  className="textarea"
                />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Tags (comma separated)</label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  placeholder="React, Tailwind, TypeScript"
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Project URL</label>
                <input
                  type="url"
                  value={formData.project_url}
                  onChange={(e) => setFormData({ ...formData, project_url: e.target.value })}
                  placeholder="https://github.com/..."
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Photo URL</label>
                <input
                  type="url"
                  value={formData.photo_url}
                  onChange={(e) => setFormData({ ...formData, photo_url: e.target.value })}
                  placeholder="https://example.com/project-image.jpg"
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Icon (emoji)</label>
                <input
                  type="text"
                  value={formData.icon}
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                  placeholder="🚀"
                  maxLength={2}
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Gradient Color</label>
                <select
                  value={formData.color}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                  className="select"
                >
                  <option>from-blue-500 to-purple-500</option>
                  <option>from-purple-500 to-pink-500</option>
                  <option>from-pink-500 to-rose-500</option>
                  <option>from-indigo-500 to-purple-500</option>
                  <option>from-green-500 to-emerald-500</option>
                </select>
              </div>
              <div className="btn-row" style={{ gridColumn: '1 / -1' }}>
                <button type="submit" disabled={isSaving} className="btn btn-primary" style={{ flex: 1 }}>
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
                <button type="button" onClick={resetForm} className="btn btn-soft" style={{ flex: 1 }}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="panel panel-body muted">Loading...</div>
      ) : projects.length === 0 ? (
        <div className="panel panel-body muted">No projects yet. Add one to get started!</div>
      ) : (
        <div className="stack">
          {projects.map((project) => (
            <article key={project.id} className="record-card stack">
              {project.photo_url && (
                <img
                  src={project.photo_url}
                  alt={project.title}
                  className="record-photo"
                  loading="lazy"
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                  }}
                />
              )}
              <div className="record-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', flex: 1 }}>
                  <span style={{ fontSize: '1.5rem' }}>{project.icon}</span>
                  <div style={{ flex: 1 }}>
                    <h4 className="record-title">{project.title}</h4>
                    <p className="record-meta" style={{ marginTop: '0.25rem' }}>{project.description}</p>
                  </div>
                </div>
              </div>
              <div className="tag-list">
                {project.tags.map((tag) => (
                  <span key={tag} className="tag">
                    {tag}
                  </span>
                ))}
              </div>
              {project.project_url && (
                <a
                  href={project.project_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="record-meta"
                >
                  View Project →
                </a>
              )}
              <div className="btn-row">
                <button onClick={() => handleEdit(project)} className="btn btn-outline" style={{ flex: 1 }}>
                  Edit
                </button>
                <button onClick={() => deleteProject(project.id)} disabled={isDeleting} className="btn btn-danger" style={{ flex: 1 }}>
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
