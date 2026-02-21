export interface Certificate {
  id: string
  title: string
  issuer: string
  date: string
  certificate_url: string
  photo_url?: string | null
  icon: string
  color: string
  created_at?: string
  updated_at?: string
}

export interface Project {
  id: string
  title: string
  description: string
  tags: string[]
  project_url: string
  photo_url?: string | null
  icon: string
  color: string
  created_at?: string
  updated_at?: string
}

export interface SkillLanguage {
  id: string
  name: string
  level: string
  photo_url?: string | null
  created_at?: string
  updated_at?: string
}

export interface SkillTechnology {
  id: string
  name: string
  level: string
  photo_url?: string | null
  created_at?: string
  updated_at?: string
}
