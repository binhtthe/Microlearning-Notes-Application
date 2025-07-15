import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '@/API/URIB';
import { RotateCcw } from 'lucide-react';

// Định nghĩa interface Atom tạm thời
interface Atom { isDeleted?: boolean | string; [key: string]: unknown; }

interface RestoreNoteWithAtomsModalProps {
  noteId: string;
  onCancel: () => void;
  onConfirm: (selectedAtomIds: string[]) => void;
}

const RestoreNoteWithAtomsModal: React.FC<RestoreNoteWithAtomsModalProps> = ({ noteId, onCancel, onConfirm }) => {
  // Đảm bảo state atoms là Atom[]
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [selectedAtomIds, setSelectedAtomIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectAll, setSelectAll] = useState(false);

  useEffect(() => {
    const fetchAtoms = async () => {
      setLoading(true);
      setError(null);
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          setError('No token found');
          return;
        }
        // Lấy atom thuộc note này
        const res = await axios.get(`${API_URL}/atoms`, {
          params: { noteId, includeDeleted: true }, // truyền thêm includeDeleted
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log('RestoreNoteWithAtomsModal API response:', res.data);
        const atomsRaw = res.data?.data?.atoms || [];
        console.log('RestoreNoteWithAtomsModal atomsRaw:', atomsRaw);
        // Lọc atom đã xóa mềm
        const filtered = atomsRaw.filter((atom: Atom) => atom.isDeleted === true || atom.isDeleted === 'true');
        console.log('RestoreNoteWithAtomsModal filtered:', filtered);
        setAtoms(filtered);
        setSelectedAtomIds([]);
        setSelectAll(false);
      } catch {
        setError('Failed to fetch atoms');
      } finally {
        setLoading(false);
      }
    };
    fetchAtoms();
  }, [noteId]);

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedAtomIds([]);
      setSelectAll(false);
    } else {
      setSelectedAtomIds(atoms.map(atom => atom.atomId as string));
      setSelectAll(true);
    }
  };

  const handleCheckboxChange = (atomId: string) => {
    if (selectedAtomIds.includes(atomId)) {
      setSelectedAtomIds(selectedAtomIds.filter(id => id !== atomId));
      setSelectAll(false);
    } else {
      const newSelected = [...selectedAtomIds, atomId];
      setSelectedAtomIds(newSelected);
      if (newSelected.length === atoms.length) setSelectAll(true);
    }
  };

  return (
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
      <div className="bg-white p-8 pt-4 rounded-2xl shadow-2xl w-96 max-w-[90vw] flex flex-col items-center animate-fadeIn">
        <h3 className="text-lg font-semibold mb-4 text-green-700 flex items-center gap-2">
          <RotateCcw className="w-6 h-6 text-green-600" />
          Restore Note
        </h3>
        {/* Thông báo chỉ hiện khi có atom */}
        {atoms.length > 0 && (
          <p className="text-sm text-gray-700 mb-4 text-center">
            Select atoms you want to restore with this note:
          </p>
        )}
        {loading ? (
          <div className="text-center text-gray-500 mb-4">Loading atoms...</div>
        ) : error ? (
          <div className="text-center text-red-500 mb-4">{error}</div>
        ) : atoms.length === 0 ? (
          // Nếu không có atom, chỉ hiển thị nút xác nhận restore note như popup confirm bình thường
          null
        ) : (
          <div className="w-full mb-0 max-h-48 overflow-y-auto border rounded-md p-2 bg-gray-50">
            <div className="flex items-center mb-2">
              <input
                type="checkbox"
                checked={selectAll}
                onChange={handleSelectAll}
                id="selectAllAtomsRestore"
                className="mr-2"
              />
              <label htmlFor="selectAllAtomsRestore" className="font-medium cursor-pointer">Select All</label>
            </div>
            {atoms.map((atom, idx) => (
              <div
                key={atom.atomId as string}
                className="flex items-center gap-2 mb-2 p-2 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 transition"
              >
                <input
                  type="checkbox"
                  checked={selectedAtomIds.includes(atom.atomId as string)}
                  onChange={() => handleCheckboxChange(atom.atomId as string)}
                  id={`restore-atom-${atom.atomId}`}
                  className="accent-green-600 w-4 h-4"
                />
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor={`restore-atom-${atom.atomId}`}
                    className="cursor-pointer text-sm font-medium text-gray-800 truncate"
                    title={(atom.title as string) || (atom.atomId as string)}
                  >
                    <span className="mr-2 text-gray-400">{idx + 1}.</span>
                    {(atom.title as string) || (atom.atomId as string)}
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="flex flex-col gap-2 w-full">
          <button
            onClick={() => {
              console.log('[RestoreNoteWithAtomsModal] Restore note clicked', { noteId, selectedAtomIds });
              onConfirm(selectedAtomIds);
            }}
            className="mt-8 px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md bg-green-600 hover:bg-green-700 disabled:opacity-60"
            disabled={loading}
          >
            Restore note
          </button>
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors mt-2"
            disabled={loading}
          >
            Cancel
          </button>
        </div>
      </div>
      <style jsx global>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: none; }
        }
        .animate-fadeIn { animation: fadeIn 0.25s ease; }
        @keyframes fadeInOverlay {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fadeInOverlay { animation: fadeInOverlay 0.25s ease; }
      `}</style>
    </div>
  );
};

export default RestoreNoteWithAtomsModal; 