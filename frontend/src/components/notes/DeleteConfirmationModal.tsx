interface DeleteModalProps {
    noteId: string;
    onCancel: () => void;
    onConfirm: (noteId: string) => void;
  }
  
  export default function DeleteConfirmationModal({ noteId, onCancel, onConfirm }: DeleteModalProps) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-30 flex justify-center items-center z-50">
        <div className="bg-white p-6 rounded-lg shadow-md w-96">
          <h3 className="text-lg font-semibold mb-4">Delete Note</h3>
          <p className="text-sm text-gray-700 mb-6">Are you sure you want to delete this note? This action cannot be undone.</p>
          <div className="flex justify-end space-x-2">
            <button
              onClick={onCancel}
              className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-md"
            >
              Cancel
            </button>
            <button
              onClick={() => onConfirm(noteId)}
              className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    );
  }
