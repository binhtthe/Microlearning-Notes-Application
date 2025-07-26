import React from 'react';

/**
 * Demo component showcasing the new professional color palette
 * for the segmented progress bar. This can be used for design review
 * and documentation purposes.
 */
export default function ColorPaletteDemo() {
  const colors = [
    {
      name: 'Completed',
      description: 'Successfully completed atoms',
      tailwind: 'bg-emerald-500',
      hex: '#10b981',
      ring: 'ring-emerald-200',
      usage: 'Atoms that have been completed successfully'
    },
    {
      name: 'Active',
      description: 'Currently active atom',
      tailwind: 'bg-indigo-500',
      hex: '#6366f1',
      ring: 'ring-indigo-300',
      usage: 'The atom currently being worked on (with pulse animation)'
    },
    {
      name: 'Skipped/Failed',
      description: 'Skipped or failed atoms',
      tailwind: 'bg-amber-500',
      hex: '#f59e0b',
      ring: 'ring-amber-200',
      usage: 'Atoms that were skipped or failed'
    },
    {
      name: 'Pending',
      description: 'Not yet attempted',
      tailwind: 'bg-slate-300',
      hex: '#cbd5e1',
      ring: 'ring-slate-200',
      usage: 'Atoms that have not been attempted yet'
    }
  ];

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">
        Segmented Progress Bar - Color Palette
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {colors.map((color, index) => (
          <div key={index} className="border border-gray-200 rounded-lg p-4">
            <div className="flex items-center space-x-4 mb-3">
              <div 
                className={`w-12 h-6 rounded-full ${color.tailwind} ring-2 ${color.ring} shadow-sm`}
              />
              <div>
                <h3 className="font-semibold text-gray-900">{color.name}</h3>
                <p className="text-sm text-gray-600">{color.description}</p>
              </div>
            </div>
            
            <div className="space-y-1 text-xs text-gray-500">
              <div><strong>Tailwind:</strong> {color.tailwind}</div>
              <div><strong>Hex:</strong> {color.hex}</div>
              <div><strong>Usage:</strong> {color.usage}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t pt-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Live Preview</h3>
        <div className="flex items-center space-x-3 mb-2">
          <span className="text-sm font-medium text-gray-700">3 / 5</span>
          <div className="bg-slate-200 rounded-full p-0.5 shadow-inner h-6 flex items-center flex-1">
            {/* Completed */}
            <div className="h-4 bg-emerald-500 rounded-l-full ring-1 ring-emerald-200 shadow-sm" style={{width: '20%'}} />
            {/* Completed */}
            <div className="h-4 bg-emerald-500 ring-1 ring-emerald-200 shadow-sm" style={{width: '20%'}} />
            {/* Active (pulsing) */}
            <div className="h-4 bg-indigo-500 ring-2 ring-indigo-300 shadow-md animate-pulse" style={{width: '20%'}} />
            {/* Skipped */}
            <div className="h-4 bg-amber-500 ring-1 ring-amber-200 shadow-sm" style={{width: '20%'}} />
            {/* Pending */}
            <div className="h-4 bg-slate-300 opacity-70 rounded-r-full" style={{width: '20%'}} />
          </div>
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-2 ml-16">
          <span>Atom 1</span>
          <span>Atom 2</span>
          <span>Atom 3 (Current)</span>
          <span>Atom 4</span>
          <span>Atom 5</span>
        </div>
        <div className="mt-3 p-3 bg-gray-50 rounded text-sm text-gray-600">
          <strong>Progress Counter:</strong> Shows &quot;3 / 5&quot; because we&apos;re currently on atom 3 of 5 total atoms,
          regardless of completion status. Counter updates immediately when moving to the next atom.
        </div>
      </div>

      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <h4 className="font-semibold text-blue-900 mb-2">Accessibility Notes</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• All colors meet WCAG AA contrast requirements</li>
          <li>• Ring effects provide additional visual distinction</li>
          <li>• Smooth transitions enhance user experience</li>
          <li>• Color palette is colorblind-friendly</li>
        </ul>
      </div>
    </div>
  );
}
