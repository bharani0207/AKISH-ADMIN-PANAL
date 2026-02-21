import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'

type AdminSettingsRow = {
  id: string
  profile_photo_url: string | null
}

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message?: unknown }).message || fallback)
  }
  return fallback
}

export default function ProfilePhotoPage() {
  const queryClient = useQueryClient()
  const [photoUrl, setPhotoUrl] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')

  const { data: profileRow, isLoading, error: loadError } = useQuery({
    queryKey: ['admin_profile_photo'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_settings')
        .select('id, profile_photo_url')
        .order('last_updated', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (error) throw error
      return data as AdminSettingsRow | null
    },
  })

  useEffect(() => {
    setPhotoUrl(profileRow?.profile_photo_url || '')
  }, [profileRow])

  const { mutate: savePhoto, isPending: isSaving } = useMutation({
    mutationFn: async (nextPhotoUrl: string) => {
      const payload = {
        profile_photo_url: nextPhotoUrl || null,
        last_updated: new Date().toISOString(),
      }

      if (profileRow?.id) {
        const { error } = await supabase
          .from('admin_settings')
          .update(payload)
          .eq('id', profileRow.id)

        if (error) throw error
        return
      }

      const defaultPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'AKISHWAR128'
      const { error } = await supabase
        .from('admin_settings')
        .insert([
          {
            admin_password: defaultPassword,
            ...payload,
          },
        ])

      if (error) throw error
    },
    onSuccess: () => {
      setActionError('')
      setActionSuccess('Profile photo updated successfully.')
      queryClient.invalidateQueries({ queryKey: ['admin_profile_photo'] })
    },
    onError: (error: unknown) => {
      setActionSuccess('')
      setActionError(getErrorMessage(error, 'Failed to update profile photo.'))
    },
  })

  useEffect(() => {
    if (!actionSuccess) return
    const timer = setTimeout(() => setActionSuccess(''), 2500)
    return () => clearTimeout(timer)
  }, [actionSuccess])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setActionError('')
    setActionSuccess('')
    savePhoto(photoUrl.trim())
  }

  return (
    <section className="stack">
      <div className="panel-header" style={{ padding: 0 }}>
        <h2 className="panel-title">Profile Photo</h2>
      </div>

      {actionSuccess && <div className="success-box">{actionSuccess}</div>}

      {(actionError || loadError) && (
        <div className="error-box">
          {actionError || getErrorMessage(loadError, 'Failed to load profile photo settings.')}
        </div>
      )}

      <div className="panel">
        <div className="panel-body stack">
          <h3 className="record-title">Edit User Photo</h3>
          <form onSubmit={handleSubmit} className="stack">
            <div className="form-group">
              <label className="form-label">Photo URL</label>
              <input
                type="url"
                value={photoUrl}
                onChange={(e) => setPhotoUrl(e.target.value)}
                placeholder="https://example.com/profile-photo.jpg"
                className="input"
              />
            </div>

            {photoUrl && (
              <div className="stack" style={{ maxWidth: '220px' }}>
                <p className="record-meta">Preview</p>
                <img
                  src={photoUrl}
                  alt="Profile preview"
                  className="record-photo"
                  onError={(e) => {
                    ;(e.currentTarget as HTMLImageElement).style.display = 'none'
                  }}
                />
              </div>
            )}

            <div className="btn-row">
              <button type="submit" disabled={isSaving || isLoading} className="btn btn-primary" style={{ flex: 1 }}>
                {isSaving ? 'Saving...' : 'Save Photo'}
              </button>
              <button
                type="button"
                className="btn btn-soft"
                style={{ flex: 1 }}
                onClick={() => {
                  setActionError('')
                  setActionSuccess('')
                  setPhotoUrl('')
                }}
              >
                Clear
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  )
}
