import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '@/API/URIB';
import { X, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import { decodeJWT } from '@/utils/auth';
import { NotificationData } from '@/types/Notification';//import NotificationData

// Interface for the raw API response from the backend (PascalCase properties)
interface BackendAtomResponse {
  AtomId: string;
  Content: string;
  IsArchived: boolean;
  Title: string;
}

interface Atom {
  id: string;
  content: string;
  isArchived: boolean;
  title: string;
}

interface ArchiveNoteModalProps {
  noteId: string;
  onCancel: () => void;
  onConfirm: () => void;
  setNotification: React.Dispatch<React.SetStateAction<NotificationData | null>>;
}

export default function ArchiveNoteModal({ noteId, onCancel, onConfirm, setNotification }: ArchiveNoteModalProps) {
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [selectedAtoms, setSelectedAtoms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Move fetchAtoms outside useEffect and wrap in useCallback
  const fetchAtoms = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        onCancel();
        return;
      }

      const decoded = decodeJWT(token);
      const userId = decoded?.sub || decoded?.userId || decoded?.user_id;

      if (!userId) {
        console.warn('No userId found in token');
        onCancel();
        return;
      }

      // Fetch atoms for the specific note
      const response = await axios.get(`${API_URL}/atoms`, {
        params: { noteId: noteId },
        headers: {
          Authorization: `Bearer ${token}`,
          'x-user-id': userId
        }
      });
      // console.log('ArchiveNoteModal: API Response:', response);
      // console.log('ArchiveNoteModal: API Response:', response.data);
      // console.log("ArchiveNoteModal: Fetching atoms for noteId:", noteId);
      // Update how we access the atoms from the response
      const apiAtoms = response.data?.Data?.Atoms || [];
      // console.log('ArchiveNoteModal: Extracted atoms:', apiAtoms);

      const mappedAtoms: Atom[] = apiAtoms.map((atom: BackendAtomResponse) => ({
        id: atom.AtomId,
        title: atom.Title || (atom.Content ? atom.Content.substring(0, 50) + '...' : 'No content'),
        content: atom.Content,
        isArchived: atom.IsArchived || false,
      }));

      console.log('ArchiveNoteModal: Mapped atoms:', mappedAtoms);
      setAtoms(mappedAtoms);
      // Initialize selected atoms to all atoms if they are not archived
      setSelectedAtoms(mappedAtoms.filter(atom => !atom.isArchived).map(atom => atom.id));
    } catch (error) {
      console.error('Failed to fetch atoms:', error);
      toast.error('Failed to load atoms.');
    } finally {
      setLoading(false);
    }
  }, [noteId, onCancel]); // Add noteId and onCancel to useCallback dependencies

  useEffect(() => {
    if (noteId) {
      fetchAtoms();
    }
  }, [noteId, fetchAtoms]);

  const handleSelectAll = () => {
    if (selectedAtoms.length === atoms.length) {
      setSelectedAtoms([]);
    } else {
      setSelectedAtoms(atoms.map(atom => atom.id));
    }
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
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('No token found');
        return;
      }
  
      const decoded = decodeJWT(token);
      const userId = decoded?.sub || decoded?.userId || decoded?.user_id;
  
      if (!userId) {
        console.warn('Missing userId');
        return;
      }
  
      // Archive the note
      await axios.put(`${API_URL}/notes/${noteId}/archive`, {
        archive: true
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'x-user-id': userId
        }
      });
  
      // Archive selected atoms
      if (selectedAtoms.length > 0) {
        await axios.put(`${API_URL}/atoms/batch-archive`, {
          noteId,
          atomIds: selectedAtoms,
          archive: true
        }, {
          headers: {
            Authorization: `Bearer ${token}`,
            'x-user-id': userId
          }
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
  

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-[var(--card)] rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">Archive Note</h2>
          <button
            onClick={onCancel}
            className="text-[var(--muted)] hover:text-[var(--foreground)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        <div className="mb-4">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedAtoms.length === atoms.length}
              onChange={handleSelectAll}
              className="rounded border-[var(--border)]"
            />
            <span>Select All Atoms</span>
          </label>
        </div>

        {loading ? (
          <div className="text-center py-4">Loading atoms...</div>
        ) : atoms.length === 0 ? (
          <div className="text-center py-4 text-[var(--muted)]">No atoms found in this note.</div>
        ) : (
          <div className="space-y-2 mb-6">
            {atoms.map((atom) => (
              <label
                key={atom.id}
                className="flex items-start space-x-3 p-3 rounded-lg hover:bg-[var(--accent)] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedAtoms.includes(atom.id)}
                  onChange={() => handleAtomSelect(atom.id)}
                  className="mt-1 rounded border-[var(--border)]"
                />
                <span className="flex-1">{atom.content}</span>
              </label>
            ))}
          </div>
        )}

        <div className="flex justify-end space-x-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-[var(--border)] hover:bg-[var(--accent)]"
          >
            Cancel
          </button>
          <button
            onClick={handleArchive}
            className="px-4 py-2 rounded-lg bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] flex items-center space-x-2"
          >
            <Check className="w-4 h-4" />
            <span>Archive Note & Selected Atoms</span>
          </button>
        </div>
      </div>
    </div>
  );
}