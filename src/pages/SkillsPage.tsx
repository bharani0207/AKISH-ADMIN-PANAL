import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { SkillLanguage, SkillTechnology } from '../types'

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

export default function SkillsPage() {
  const queryClient = useQueryClient()
  const [editingType, setEditingType] = useState<'language' | 'technology' | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    level: 'Intermediate',
    photo_url: '',
  })

  // Fetch languages
  const { data: languages = [], isLoading: loadingLanguages, error: languagesError } = useQuery({
    queryKey: ['skills_languages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('skills_languages')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data as SkillLanguage[]
    },
  })

  // Fetch technologies
  const { data: technologies = [], isLoading: loadingTechs, error: technologiesError } = useQuery({
    queryKey: ['skills_technologies'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('skills_technologies')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      return data as SkillTechnology[]
    },
  })

  // Add/Update mutation
  const { mutate: saveSkill, isPending: isSaving } = useMutation({
    mutationFn: async (formValues: typeof formData) => {
      if (!editingType) {
        throw new Error('Please choose whether you are editing a language or technology.')
      }

      const table = editingType === 'language' ? 'skills_languages' : 'skills_technologies'
      const payloadWithoutPhoto = {
        name: formValues.name,
        level: formValues.level,
      }

      if (editingId) {
        const { error } = await supabase.from(table).update(formValues).eq('id', editingId)

        if (error) {
          if (isMissingPhotoColumnError(error)) {
            const { error: retryError } = await supabase.from(table).update(payloadWithoutPhoto).eq('id', editingId)
            if (retryError) throw retryError
            return
          }
          throw error
        }
      } else {
        const { error } = await supabase.from(table).insert([formValues])

        if (error) {
          if (isMissingPhotoColumnError(error)) {
            const { error: retryError } = await supabase.from(table).insert([payloadWithoutPhoto])
            if (retryError) throw retryError
            return
          }
          throw error
        }
      }
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess(editingId ? 'Skill updated successfully.' : 'Skill added successfully.')
      if (editingType === 'language') {
        queryClient.invalidateQueries({ queryKey: ['skills_languages'] })
      } else {
        queryClient.invalidateQueries({ queryKey: ['skills_technologies'] })
      }
      resetForm()
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to save skill.')
      setActionSuccess('')
      setActionError(message)
    },
  })

  // Delete mutation
  const { mutate: deleteSkill, isPending: isDeleting } = useMutation({
    mutationFn: async (payload: { id: string; type: 'language' | 'technology' }) => {
      const table = payload.type === 'language' ? 'skills_languages' : 'skills_technologies'
      const { error } = await supabase.from(table).delete().eq('id', payload.id)

      if (error) throw error
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess('Skill deleted successfully.')
      queryClient.invalidateQueries({ queryKey: ['skills_languages'] })
      queryClient.invalidateQueries({ queryKey: ['skills_technologies'] })
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to delete skill.')
      setActionSuccess('')
      setActionError(message)
    },
  })

  const resetForm = () => {
    setFormData({
      name: '',
      level: 'Intermediate',
      photo_url: '',
    })
    setEditingId(null)
    setEditingType(null)
    setShowForm(false)
    setActionError('')
  }

  const handleAddSkill = (type: 'language' | 'technology') => {
    setActionError('')
    setActionSuccess('')
    setEditingType(type)
    setShowForm(true)
  }

  const handleEdit = (skill: SkillLanguage | SkillTechnology, type: 'language' | 'technology') => {
    setActionError('')
    setActionSuccess('')
    setFormData({
      name: skill.name,
      level: skill.level,
      photo_url: skill.photo_url || '',
    })
    setEditingId(skill.id)
    setEditingType(type)
    setShowForm(true)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setActionError('')
    setActionSuccess('')
    saveSkill(formData)
  }

  useEffect(() => {
    if (!actionSuccess) return

    const timer = setTimeout(() => {
      setActionSuccess('')
    }, 2500)

    return () => clearTimeout(timer)
  }, [actionSuccess])

  const SkillRow = ({ skill, type }: { skill: SkillLanguage | SkillTechnology; type: 'language' | 'technology' }) => (
    <div className="record-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.7rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
        {skill.photo_url && (
          <img
            src={skill.photo_url}
            alt={skill.name}
            className="record-photo record-photo-sm"
            loading="lazy"
            onError={(e) => {
              ;(e.currentTarget as HTMLImageElement).style.display = 'none'
            }}
          />
        )}
        <div>
        <p className="record-title">{skill.name}</p>
        <p className="record-meta">{skill.level}</p>
        </div>
      </div>
      <div className="btn-row">
        <button onClick={() => handleEdit(skill, type)} className="btn btn-outline">
          Edit
        </button>
        <button onClick={() => deleteSkill({ id: skill.id, type })} disabled={isDeleting} className="btn btn-danger">
          Delete
        </button>
      </div>
    </div>
  )

  return (
    <section className="stack">
      <h2 className="panel-title">Skills</h2>

      {actionSuccess && <div className="success-box">{actionSuccess}</div>}

      {(actionError || languagesError || technologiesError) && (
        <div className="error-box">
          {actionError ||
            (languagesError instanceof Error
              ? languagesError.message
              : technologiesError instanceof Error
                ? technologiesError.message
                : 'Failed to load skills.')}
        </div>
      )}

      {showForm && (
        <div className="panel">
          <div className="panel-body stack">
            <h3 className="record-title">
              {editingId ? 'Edit Skill' : `Add New ${editingType === 'language' ? 'Language' : 'Technology'}`}
            </h3>
            <form onSubmit={handleSubmit} className="grid-2">
              <div className="form-group">
                <label className="form-label">Skill Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Python, React"
                  required
                  className="input"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Level</label>
                <select
                  value={formData.level}
                  onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                  className="select"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                  <option>Expert</option>
                </select>
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Photo URL</label>
                <input
                  type="url"
                  value={formData.photo_url}
                  onChange={(e) => setFormData({ ...formData, photo_url: e.target.value })}
                  placeholder="https://example.com/skill-image.jpg"
                  className="input"
                />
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

        <div className="panel">
          <div className="panel-body stack">
            <div className="panel-header" style={{ padding: 0 }}>
              <h3 className="record-title">Programming Languages</h3>
              {!showForm && (
                <button
                  onClick={() => handleAddSkill('language')}
                  className="btn btn-primary"
                >
                  + Add Language
                </button>
              )}
            </div>

            {loadingLanguages ? (
              <div className="muted">Loading...</div>
            ) : languages.length === 0 ? (
              <div className="muted">No languages added yet</div>
            ) : (
              <div className="stack">
                {languages.map((lang) => (
                  <SkillRow key={lang.id} skill={lang} type="language" />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-body stack">
            <div className="panel-header" style={{ padding: 0 }}>
              <h3 className="record-title">Technologies & Tools</h3>
              {!showForm && (
                <button
                  onClick={() => handleAddSkill('technology')}
                  className="btn btn-primary"
                >
                  + Add Technology
                </button>
              )}
            </div>

            {loadingTechs ? (
              <div className="muted">Loading...</div>
            ) : technologies.length === 0 ? (
              <div className="muted">No technologies added yet</div>
            ) : (
              <div className="stack">
                {technologies.map((tech) => (
                  <SkillRow key={tech.id} skill={tech} type="technology" />
                ))}
              </div>
            )}
          </div>
        </div>
    </section>
  )
}
