import { useState, useEffect, useCallback } from 'react';
import axiosInstance from '@/API/axiosInstance';
import { X, Archive, Info, CheckSquare, RefreshCcw } from 'lucide-react';
import { UINotificationData } from '@/types/notification';//import NotificationData

interface Atom {
  id: string;
  content: string;
  isArchived: boolean;
  title: string;
}

interface ArchiveNoteModalProps {
  noteId: string;
  noteTitle?: string; // Thêm prop này để hiển thị tên note
  onCancel: () => void;
  onConfirm: () => void;
  setNotification: React.Dispatch<React.SetStateAction<UINotificationData | null>>;
}

// Type for atom object returned from API
type AtomApi = {
  atomId: string;
  title?: string;
  content?: string;
  isArchived?: boolean;
};

export default function ArchiveNoteModal({ noteId, noteTitle, onCancel, onConfirm, setNotification }: ArchiveNoteModalProps) {
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [selectedAtoms, setSelectedAtoms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Move fetchAtoms outside useEffect and wrap in useCallback
  const fetchAtoms = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch atoms for the specific note
      const response = await axiosInstance.get(`/atoms`, {
        params: { noteId: noteId },
      });
      // Đảm bảo lấy đúng danh sách atoms
      const apiAtoms: AtomApi[] = response.data?.data?.atoms || [];
      if (!Array.isArray(apiAtoms)) {
        setError('API did not return a valid atom list');
        setAtoms([]);
        return;
      }
      const mappedAtoms: Atom[] = apiAtoms.map((atom: AtomApi) => ({
        id: atom.atomId,
        title: atom.title || (atom.content ? atom.content.replace(/<[^>]+>/g, '').substring(0, 50) + '...' : 'No content'),
        content: atom.content || '',
        isArchived: atom.isArchived || false,
      }));
      setAtoms(mappedAtoms);
      // Initialize selected atoms to all atoms if they are not archived
      setSelectedAtoms(mappedAtoms.filter(atom => !atom.isArchived).map(atom => atom.id));
    } catch {
      setError('Failed to fetch atoms');
      setAtoms([]);
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (noteId) {
      fetchAtoms();
    }
  }, [noteId, fetchAtoms]);

  // Các hàm chọn All, None, Toggle
  const handleSelectAll = () => {
    setSelectedAtoms(atoms.map(atom => atom.id));
  };
  const handleSelectNone = () => {
    setSelectedAtoms([]);
  };
  const handleToggle = () => {
    const newSelected = atoms.filter(atom => !selectedAtoms.includes(atom.id)).map(atom => atom.id);
    setSelectedAtoms(newSelected);
  };

  const handleAtomSelect = (atomId: string) => {
    setSelectedAtoms(prev => 
      prev.includes(atomId)
        ? prev.filter(id => id !== atomId)
        : [...prev, atomId]
    );
  };

  const handleArchive = async () => {
  //   console.log("Archiving note:", noteId);
  // console.log("Archiving atoms:", selectedAtoms);
    try {
      // Archive the note
      await axiosInstance.put(`/notes/${noteId}/archive`, {
        archive: true
      });
      // Archive selected atoms
      if (selectedAtoms.length > 0) {
        await axiosInstance.put(`/atoms/batch-archive`, {
          noteId,
          atomIds: selectedAtoms,
          archive: true
        });
      }

      setNotification({
        title: 'Note Archived 📦',
        message: 'The note and selected knowledge atoms have been successfully archived.',
         type: 'success'
      });
      onConfirm();
    } catch (err) {
      setError('Failed to archive note and atoms');
      console.error('Error archiving:', err);
    }
  };
  

  // Quick selection active state
  const isAll = selectedAtoms.length === atoms.length && atoms.length > 0;
  const isNone = selectedAtoms.length === 0;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[var(--card)] rounded-2xl p-0 w-full max-w-md max-h-[90vh] overflow-y-auto shadow-lg">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border)] bg-white rounded-t-2xl">
          <div className="flex items-center gap-2">
            <span className="bg-orange-100 text-orange-400 rounded-full p-1"><Archive className="w-5 h-5" /></span>
            <span className="text-lg font-bold text-orange-400">Archive Note</span>
          </div>
          <button onClick={onCancel} className="text-[var(--muted)] hover:text-[var(--foreground)]"><X className="w-5 h-5" /></button>
        </div>
        {/* Description */}
        <div className="px-6 pt-4 pb-4 text-[var(--foreground-secondary)] text-sm text-center">
          Archiving note <span className="font-semibold">&quot;{noteTitle || 'Untitled document'}&quot;</span>. Choose which atoms to archive with this note:
        </div>
        {/* Info box - alert style */}
        <div className="px-6 pb-2">
          <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-xs text-blue-700 mb-3">
            <Info className="w-6 h-6 text-blue-400" />
            <span>You can select all atoms, none, or choose individually</span>
          </div>
        </div>
        {/* Quick selection buttons */}
        <div className="flex gap-2 px-6 pb-2">
          <button onClick={handleSelectAll} className={`flex-1 py-2 rounded-lg border font-semibold flex items-center justify-center gap-1 transition-colors ${isAll ? 'bg-orange-400 text-white border-orange-400 shadow' : 'bg-white text-orange-400 border-orange-300 hover:bg-orange-50'}`}>
            <CheckSquare className="w-4 h-4" /> All
          </button>
          <button onClick={handleSelectNone} className={`flex-1 py-2 rounded-lg border font-semibold flex items-center justify-center gap-1 transition-colors ${isNone ? 'bg-orange-400 text-white border-orange-400 shadow' : 'bg-white text-orange-400 border-orange-300 hover:bg-orange-50'}`}>
            <X className="w-4 h-4" /> None
          </button>
          <button onClick={handleToggle} className="flex-1 py-2 rounded-lg border border-orange-300 text-orange-400 font-semibold flex items-center justify-center gap-1 bg-white hover:bg-orange-50 transition-colors">
            <RefreshCcw className="w-4 h-4" /> Toggle
          </button>
        </div>
        {/* Atom list */}
        <div className="px-6 pb-2 max-h-60 overflow-y-auto">
          {loading ? (
            <div className="text-center py-4">Loading atoms...</div>
          ) : error ? (
            <div className="text-center py-4 text-red-500">{error}</div>
          ) : atoms.length === 0 ? (
            <div className="text-center py-4 text-[var(--muted)]">No atoms found in this note.</div>
          ) : (
            <div className="space-y-3">
              {atoms.map((atom) => (
                <label key={atom.id} className="flex items-center gap-3 p-3 bg-gray-100 border-2 border-black rounded-xl hover:bg-orange-50 cursor-pointer text-base transition-all">
                  <input
                    type="checkbox"
                    checked={selectedAtoms.includes(atom.id)}
                    onChange={() => handleAtomSelect(atom.id)}
                    className="accent-orange-400 w-5 h-5 rounded border-[var(--border)] cursor-pointer"
                  />
                  <span className="text-[var(--foreground)] break-words">{atom.title}</span>
                </label>
              ))}
            </div>
          )}
        </div>
        {/* Summary */}
        <div className="px-6 pb-2 text-xs text-gray-600 text-center font-medium">
          {selectedAtoms.length} of {atoms.length} atoms selected
        </div>
        {/* Actions */}
        <div className="flex gap-2 px-6 py-4 border-t border-[var(--border)] bg-white rounded-b-2xl">
          <button
            onClick={onCancel}
            className="flex-1 py-2 rounded-lg border border-gray-300 text-gray-600 bg-white hover:bg-gray-100 font-medium shadow-md flex items-center justify-center gap-2 transition-all"
          >
            <X className="w-4 h-4" /> Cancel
          </button>
          <button
            onClick={handleArchive}
            className={`flex-1 py-2 rounded-lg font-semibold flex items-center justify-center gap-2 shadow-md transition-colors ${selectedAtoms.length === 0 ? 'bg-orange-200 text-white cursor-not-allowed' : 'bg-orange-400 text-white hover:bg-orange-500'}`}
            disabled={selectedAtoms.length === 0}
          >
            <Archive className="w-4 h-4" /> Archive
          </button>
        </div>
      </div>
    </div>
  );
}