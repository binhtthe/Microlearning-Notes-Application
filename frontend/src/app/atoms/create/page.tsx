'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Save, Brain, Star, Loader2 } from 'lucide-react'
import Sidebar from '@/components/Sidebar'
import { atomService } from '@/services/atomService'

const atomTypes = [
  { value: 'concept', label: 'Concept' },
  { value: 'fact', label: 'Fact' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'principle', label: 'Principle' },
  { value: 'example', label: 'Example' },
  { value: 'definition', label: 'Definition' }
]

// Difficulty indicator component with 5 brain icons
function DifficultySelector({ level, onChange }: { level: number; onChange: (level: number) => void }) {
  const brains = Array.from({ length: 5 }, (_, i) => i + 1);
  
  return (
    <div className="flex items-center space-x-2">
      <span className="text-sm font-medium text-[var(--foreground)]">Difficulty:</span>
      <div className="flex items-center space-x-1">
        {brains.map((brain) => (
          <button
            key={brain}
            type="button"
            onClick={() => onChange(brain)}
            className="p-1 rounded hover:bg-[var(--accent)] transition-colors"
          >
            <Brain
              size={20}
              className={brain <= level ? "text-purple-600" : "text-gray-300"}
              fill={brain <= level ? "currentColor" : "none"}
            />
          </button>
        ))}
      </div>
      <span className="text-sm text-[var(--foreground-secondary)]">{level}/5</span>
    </div>
  )
}

// Importance indicator component with 5 star icons
function ImportanceSelector({ level, onChange }: { level: number; onChange: (level: number) => void }) {
  const stars = Array.from({ length: 5 }, (_, i) => i + 1);
  
  return (
    <div className="flex items-center space-x-2">
      <span className="text-sm font-medium text-[var(--foreground)]">Importance:</span>
      <div className="flex items-center space-x-1">
        {stars.map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            className="p-1 rounded hover:bg-[var(--accent)] transition-colors"
          >
            <Star
              size={20}
              className={star <= level ? "text-yellow-500" : "text-gray-300"}
              fill={star <= level ? "currentColor" : "none"}
            />
          </button>
        ))}
      </div>
      <span className="text-sm text-[var(--foreground-secondary)]">{level}/5</span>
    </div>
  )
}

export default function CreateAtomPage() {
  const router = useRouter()
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  
  // Form state
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [type, setType] = useState('concept')
  const [importance, setImportance] = useState(3)
  const [difficulty, setDifficulty] = useState(3)
  const [tags, setTags] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      setError('Title and content are required')
      return
    }

    setIsSaving(true)
    setError(null)
    
    try {
      const tagsArray = tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
      
      const newAtom = await atomService.createAtom({
        title: title.trim(),
        content: content.trim(),
        type,
        importance,
        difficulty,
        tags: tagsArray
      })
      
      if (newAtom) {
        // Navigate back to all atoms page
        router.push('/atoms/all')
      } else {
        setError('Failed to create atom. Please try again.')
      }
    } catch (error) {
      console.error('Error creating atom:', error)
      setError('Failed to create atom. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleBack = () => {
    router.push('/atoms/all')
  }

  return (
    <div className="flex h-screen bg-[var(--background)]">
      {/* Sidebar */}
      <Sidebar
        todayReviewCount={0}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <div className={`flex-1 flex flex-col ${sidebarCollapsed ? 'ml-20' : 'ml-64'} transition-all duration-300`}>
        {/* Header */}
        <header className="bg-[var(--background-secondary)] border-b border-[var(--border)] px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={handleBack}
                className="flex items-center space-x-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to All Atoms</span>
              </button>
              <div className="h-6 w-px bg-[var(--border)]" />
              <h1 className="text-xl font-semibold text-[var(--foreground)]">Create New Atom</h1>
            </div>
            <button
              onClick={handleSave}
              disabled={isSaving || !title.trim() || !content.trim()}
              className="flex items-center space-x-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{isSaving ? 'Creating...' : 'Create Atom'}</span>
            </button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Error Message */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter atom title..."
                className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-3 px-4 text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
              />
            </div>

            {/* Content */}
            <div>
              <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                Content *
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Enter atom content..."
                rows={12}
                className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-3 px-4 text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent resize-vertical"
              />
            </div>

            {/* Type and Metadata */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Type */}
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                  Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-3 px-4 text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
                >
                  {atomTypes.map((atomType) => (
                    <option key={atomType.value} value={atomType.value}>
                      {atomType.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tags */}
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                  Tags
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Enter tags separated by commas..."
                  className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-3 px-4 text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
                />
              </div>
            </div>

            {/* Difficulty and Importance */}
            <div className="space-y-6 bg-[var(--card)] rounded-lg p-6 border border-[var(--border)]">
              <h3 className="text-lg font-medium text-[var(--foreground)]">Assessment</h3>
              <DifficultySelector level={difficulty} onChange={setDifficulty} />
              <ImportanceSelector level={importance} onChange={setImportance} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
