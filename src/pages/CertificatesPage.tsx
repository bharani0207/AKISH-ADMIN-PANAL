import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { Certificate } from '../types'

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

export default function CertificatesPage() {
  const queryClient = useQueryClient()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [formData, setFormData] = useState({
    title: '',
    issuer: '',
    date: '',
    certificate_url: '',
    photo_url: '',
    icon: '🎓',
    color: 'from-blue-500 to-cyan-500',
  })

  // Fetch certificates
  const { data: certificates = [], isLoading, error: loadError } = useQuery({
    queryKey: ['certificates'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data as Certificate[]
    },
  })

  // Add/Update mutation
  const { mutate: saveCertificate, isPending: isSaving } = useMutation({
    mutationFn: async (formValues: typeof formData) => {
      const payloadWithoutPhoto = {
        title: formValues.title,
        issuer: formValues.issuer,
        date: formValues.date,
        certificate_url: formValues.certificate_url,
        icon: formValues.icon,
        color: formValues.color,
      }

      if (editingId) {
        const { error } = await supabase
          .from('certificates')
          .update(formValues)
          .eq('id', editingId)

        if (error) {
          if (isMissingPhotoColumnError(error)) {
            const { error: retryError } = await supabase
              .from('certificates')
              .update(payloadWithoutPhoto)
              .eq('id', editingId)
            if (retryError) throw retryError
            return
          }
          throw error
        }
      } else {
        const { error } = await supabase
          .from('certificates')
          .insert([formValues])

        if (error) {
          if (isMissingPhotoColumnError(error)) {
            const { error: retryError } = await supabase
              .from('certificates')
              .insert([payloadWithoutPhoto])
            if (retryError) throw retryError
            return
          }
          throw error
        }
      }
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess(editingId ? 'Certificate updated successfully.' : 'Certificate added successfully.')
      queryClient.invalidateQueries({ queryKey: ['certificates'] })
      resetForm()
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to save certificate.')
      setActionSuccess('')
      setActionError(message)
    },
  })

  // Delete mutation
  const { mutate: deleteCertificate, isPending: isDeleting } = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('certificates')
        .delete()
        .eq('id', id)

      if (error) throw error
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess('Certificate deleted successfully.')
      queryClient.invalidateQueries({ queryKey: ['certificates'] })
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to delete certificate.')
      setActionSuccess('')
      setActionError(message)
    },
  })

  const resetForm = () => {
    setFormData({
      title: '',
      issuer: '',
      date: '',
      certificate_url: '',
      photo_url: '',
      icon: '🎓',
      color: 'from-blue-500 to-cyan-500',
    })
    setEditingId(null)
    setShowForm(false)
    setActionError('')
  }

  const handleEdit = (cert: Certificate) => {
    setActionError('')
    setActionSuccess('')
    setFormData({
      title: cert.title,
      issuer: cert.issuer,
      date: cert.date,
      certificate_url: cert.certificate_url,
      photo_url: cert.photo_url || '',
      icon: cert.icon,
      color: cert.color,
    })
    setEditingId(cert.id)
    setShowForm(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setActionError('')
    setActionSuccess('')
    saveCertificate(formData)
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
        <h2 className="panel-title">Certificates</h2>
        <button onClick={() => {
          setActionError('')
          setActionSuccess('')
          setShowForm(!showForm)
        }} className="btn btn-primary">
          {showForm ? 'Cancel' : '+ Add Certificate'}
        </button>
      </div>

      {actionSuccess && <div className="success-box">{actionSuccess}</div>}

      {(actionError || loadError) && (
        <div className="error-box">
          {actionError || (loadError instanceof Error ? loadError.message : 'Failed to load certificates.')}
        </div>
      )}

      {showForm && (
        <div className="panel">
          <div className="panel-body stack">
            <h3 className="record-title">{editingId ? 'Edit Certificate' : 'Add New Certificate'}</h3>
            <form onSubmit={handleSubmit} className="grid-2">
              <div className="form-group">
                <label className="form-label">Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Certificate title"
                  required
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Issuer</label>
                <input
                  type="text"
                  value={formData.issuer}
                  onChange={(e) => setFormData({ ...formData, issuer: e.target.value })}
                  placeholder="Issuing organization"
                  required
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Date</label>
                <input
                  type="text"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  placeholder="2024"
                  required
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Certificate URL</label>
                <input
                  type="url"
                  value={formData.certificate_url}
                  onChange={(e) => setFormData({ ...formData, certificate_url: e.target.value })}
                  placeholder="https://example.com/certificate"
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Photo URL</label>
                <input
                  type="url"
                  value={formData.photo_url}
                  onChange={(e) => setFormData({ ...formData, photo_url: e.target.value })}
                  placeholder="https://example.com/certificate-image.jpg"
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Icon (emoji)</label>
                <input
                  type="text"
                  value={formData.icon}
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
                  placeholder="🎓"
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
                  <option>from-blue-500 to-cyan-500</option>
                  <option>from-yellow-500 to-orange-500</option>
                  <option>from-purple-500 to-blue-500</option>
                  <option>from-cyan-500 to-blue-500</option>
                  <option>from-pink-500 to-rose-500</option>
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
      ) : certificates.length === 0 ? (
        <div className="panel panel-body muted">No certificates yet. Add one to get started!</div>
      ) : (
        <div className="card-list">
          {certificates.map((cert) => (
            <article key={cert.id} className="record-card stack">
              {cert.photo_url && (
                <img
                  src={cert.photo_url}
                  alt={cert.title}
                  className="record-photo"
                  loading="lazy"
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                  }}
                />
              )}
              <div className="record-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1.5rem' }}>{cert.icon}</span>
                  <div>
                    <h4 className="record-title">{cert.title}</h4>
                    <p className="record-meta">{cert.issuer}</p>
                  </div>
                </div>
              </div>
              <p className="record-meta">{cert.date}</p>
              {cert.certificate_url && (
                <a
                  href={cert.certificate_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="record-meta"
                >
                  View Certificate →
                </a>
              )}
              <div className="btn-row">
                <button onClick={() => handleEdit(cert)} className="btn btn-outline" style={{ flex: 1 }}>
                  Edit
                </button>
                <button onClick={() => deleteCertificate(cert.id)} disabled={isDeleting} className="btn btn-danger" style={{ flex: 1 }}>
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
