interface DeleteModalProps {
    noteId: string;
    onCancel: () => void;
    onConfirm: (noteId: string) => void;
    customTitle?: string;
    customMessage?: string;
    confirmText?: string;
    confirmColor?: string; // e.g. 'yellow', 'green', 'red'
}

export default function DeleteConfirmationModal({ noteId, onCancel, onConfirm, customTitle, customMessage, confirmText, confirmColor }: DeleteModalProps) {
  const colorClass = confirmColor === 'green'
    ? 'bg-green-500 hover:bg-green-600'
    : confirmColor === 'yellow'
    ? 'bg-yellow-500 hover:bg-yellow-600'
    : confirmColor === 'red'
    ? 'bg-red-600 hover:bg-red-700'
    : 'bg-yellow-500 hover:bg-yellow-600';
  return (
    <div className="fixed inset-0 bg-white/30 backdrop-blur-[4px] flex justify-center items-center z-50 animate-fadeInOverlay">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-96 max-w-[90vw] flex flex-col items-center animate-fadeIn">
        <h3 className="text-lg font-semibold mb-4 text-yellow-700 flex items-center gap-2">
          <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" className="text-yellow-500"><circle cx="12" cy="12" r="10"/><path d="M12 8v4l2 2"/></svg>
          {customTitle || 'Move Note to Recycle Bin'}
        </h3>
        <p className="text-sm text-gray-700 mb-6 text-center">{customMessage || 'Are you sure you want to move this note to the recycle bin? You can restore it later from the recycle bin.'}</p>
        <div className="flex justify-end space-x-2 w-full">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(noteId)}
            className={`px-4 py-2 text-sm text-white rounded-md transition-colors shadow-md ${colorClass}`}
          >
            {confirmText || 'Move to Recycle Bin'}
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
