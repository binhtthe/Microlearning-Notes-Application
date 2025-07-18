import { Trash2, RotateCcw } from 'lucide-react';

interface DeleteModalProps {
    noteId: string;
    onCancel: () => void;
    onConfirm: (noteId: string) => void;
    confirmText?: string;
    confirmColor?: string; // e.g. 'yellow', 'green', 'red'
    confirmType?: 'atom' | 'note';
}

export default function DeleteConfirmationModal({ noteId, onCancel, onConfirm, confirmText, confirmColor, confirmType = 'atom' }: DeleteModalProps) {
  return (
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-96 max-w-[90vw] flex flex-col items-center animate-fadeIn">
        <h3 className={`text-lg font-semibold mb-24 mt-0 flex items-center gap-2 justify-center ${confirmColor === 'green' ? 'text-green-700' : 'text-red-700'}`}>
          {confirmColor === 'green' ? (
            <RotateCcw className="w-6 h-6 text-green-600" />
          ) : (
            <Trash2 className="w-6 h-6 text-red-600" />
          )}
          {confirmColor === 'green'
            ? (confirmType === 'note' ? 'Restore Note' : 'Restore Atom')
            : (confirmType === 'note' ? 'Delete Note' : 'Delete Atom')}
        </h3>
        <div className="w-full flex flex-col items-center mt-2 gap-2">
          <button
            onClick={() => onConfirm(noteId)}
            className={`px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md disabled:opacity-60 w-3/4 ${confirmColor === 'green' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}
          >
            {confirmText || (confirmColor === 'green' ? 'Restore' : 'Move to recycle bin')}
          </button>
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors w-3/4"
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
}
