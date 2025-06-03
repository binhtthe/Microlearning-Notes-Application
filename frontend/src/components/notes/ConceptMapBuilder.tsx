"use client";

import { useState, useEffect, useRef } from 'react';
import { 
  Map, Plus, RotateCcw, Download, 
  ZoomIn, ZoomOut, Move, Eye
} from 'lucide-react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
}

interface Link {
  source: string;
  target: string;
  strength: number;
  type: 'new-old' | 'new-new';
}

interface ConceptMapBuilderProps {
  atoms: Atom[];
  links: Link[];
  // onUpdateAtomPosition?: (atomId: string, x: number, y: number) => void;
  onCreateLink?: (sourceId: string, targetId: string) => void;
  // onDeleteLink?: (sourceId: string, targetId: string) => void;
  className?: string;
}

interface NodePosition {
  x: number;
  y: number;
}

interface MapSettings {
  showLabels: boolean;
  showStrength: boolean;
  groupByTags: boolean;
  nodeSize: 'small' | 'medium' | 'large';
  linkStyle: 'straight' | 'curved';
}

export default function ConceptMapBuilder({
  atoms,
  links,
  // onUpdateAtomPosition,
  onCreateLink,
  // onDeleteLink,
  className = ""
}: ConceptMapBuilderProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [positions, setPositions] = useState<Record<string, NodePosition>>({});
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedAtom, setSelectedAtom] = useState<string | null>(null);
  // const [draggedAtom, setDraggedAtom] = useState<string | null>(null);
  const [mode, setMode] = useState<'view' | 'edit' | 'connect'>('view');
  const [settings, setSettings] = useState<MapSettings>({
    showLabels: true,
    showStrength: true,
    groupByTags: false,
    nodeSize: 'medium',
    linkStyle: 'curved'
  });
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);

  // Initialize positions using force-directed layout
  useEffect(() => {
    if (atoms.length === 0) return;

    const newPositions: Record<string, NodePosition> = {};
    const canvas = canvasRef.current;
    if (!canvas) return;

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(canvas.width, canvas.height) / 3;

    // Simple circular layout for initial positioning
    atoms.forEach((atom, index) => {
      const angle = (index / atoms.length) * 2 * Math.PI;
      newPositions[atom.id] = {
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius
      };
    });

    // Apply force-directed algorithm for better positioning
    for (let iteration = 0; iteration < 50; iteration++) {
      atoms.forEach(atom => {
        let fx = 0, fy = 0;
        const pos = newPositions[atom.id];

        // Repulsion from other atoms
        atoms.forEach(otherAtom => {
          if (atom.id === otherAtom.id) return;
          const otherPos = newPositions[otherAtom.id];
          const dx = pos.x - otherPos.x;
          const dy = pos.y - otherPos.y;
          const distance = Math.sqrt(dx * dx + dy * dy) || 1;
          const force = 1000 / (distance * distance);
          fx += (dx / distance) * force;
          fy += (dy / distance) * force;
        });

        // Attraction from linked atoms
        links.forEach(link => {
          if (link.source === atom.id || link.target === atom.id) {
            const otherId = link.source === atom.id ? link.target : link.source;
            const otherPos = newPositions[otherId];
            if (otherPos) {
              const dx = otherPos.x - pos.x;
              const dy = otherPos.y - pos.y;
              const distance = Math.sqrt(dx * dx + dy * dy) || 1;
              const force = (link.strength / 100) * 0.1;
              fx += (dx / distance) * force;
              fy += (dy / distance) * force;
            }
          }
        });

        // Apply forces with damping
        newPositions[atom.id] = {
          x: pos.x + fx * 0.01,
          y: pos.y + fy * 0.01
        };
      });
    }

    setPositions(newPositions);
  }, [atoms, links]);

  // Canvas drawing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    // Apply zoom and pan
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // Draw grid if enabled
    if (settings.groupByTags) {
      ctx.strokeStyle = '#f0f0f0';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }
    }

    // Draw links
    links.forEach(link => {
      const sourcePos = positions[link.source];
      const targetPos = positions[link.target];
      
      if (!sourcePos || !targetPos) return;

      ctx.beginPath();
      
      if (settings.linkStyle === 'curved') {
        // Draw curved line
        const midX = (sourcePos.x + targetPos.x) / 2;
        const midY = (sourcePos.y + targetPos.y) / 2;
        const offset = 30;
        
        ctx.moveTo(sourcePos.x, sourcePos.y);
        ctx.quadraticCurveTo(midX + offset, midY - offset, targetPos.x, targetPos.y);
      } else {
        // Draw straight line
        ctx.moveTo(sourcePos.x, sourcePos.y);
        ctx.lineTo(targetPos.x, targetPos.y);
      }

      // Style based on link properties
      const alpha = (link.strength / 100) * 0.8 + 0.2;
      ctx.strokeStyle = link.type === 'new-old' 
        ? `rgba(59, 130, 246, ${alpha})` 
        : `rgba(139, 92, 246, ${alpha})`;
      ctx.lineWidth = Math.max(1, (link.strength / 100) * 4);
      ctx.stroke();

      // Draw strength label if enabled
      if (settings.showStrength) {
        const midX = (sourcePos.x + targetPos.x) / 2;
        const midY = (sourcePos.y + targetPos.y) / 2;
        
        ctx.fillStyle = '#666';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${link.strength}%`, midX, midY - 5);
      }
    });

    // Draw atoms
    atoms.forEach(atom => {
      const pos = positions[atom.id];
      if (!pos) return;

      const nodeRadius = settings.nodeSize === 'small' ? 15 : 
                        settings.nodeSize === 'medium' ? 20 : 25;

      // Node background
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, nodeRadius, 0, 2 * Math.PI);
      
      // Color based on importance
      const hue = (atom.importance / 5) * 120; // Red to green
      ctx.fillStyle = selectedAtom === atom.id 
        ? '#3b82f6' 
        : `hsl(${hue}, 70%, 60%)`;
      ctx.fill();

      // Border
      ctx.strokeStyle = selectedAtom === atom.id ? '#1d4ed8' : '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Difficulty indicator (inner circle)
      if (atom.difficulty > 3) {
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, nodeRadius * 0.6, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.fill();
      }

      // Labels
      if (settings.showLabels) {
        ctx.fillStyle = '#333';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        const label = atom.content.length > 20 
          ? atom.content.substring(0, 20) + '...' 
          : atom.content;
        ctx.fillText(label, pos.x, pos.y + nodeRadius + 15);
      }
    });

    ctx.restore();
  }, [atoms, links, positions, zoom, pan, selectedAtom, settings]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left - pan.x) / zoom;
    const y = (e.clientY - rect.top - pan.y) / zoom;

    // Find clicked atom
    const clickedAtom = atoms.find(atom => {
      const pos = positions[atom.id];
      if (!pos) return false;
      const distance = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
      return distance <= 25;
    });

    if (clickedAtom) {
      if (mode === 'connect') {
        if (connectingFrom && connectingFrom !== clickedAtom.id) {
          onCreateLink?.(connectingFrom, clickedAtom.id);
          setConnectingFrom(null);
          setMode('view');
        } else {
          setConnectingFrom(clickedAtom.id);
        }
      } else {
        setSelectedAtom(clickedAtom.id);
      }
    } else {
      setSelectedAtom(null);
      setConnectingFrom(null);
    }
  };

  const handleZoom = (delta: number) => {
    setZoom(prev => Math.max(0.1, Math.min(3, prev + delta)));
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const exportMap = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const link = document.createElement('a');
    link.download = 'concept-map.png';
    link.href = canvas.toDataURL();
    link.click();
  };

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Map className="w-5 h-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-800">Concept Map</h3>
          </div>
          
          <div className="flex items-center space-x-2">
            {/* Mode Selector */}
            <div className="flex border border-gray-300 rounded-md">
              {[
                { key: 'view', icon: Eye, label: 'View' },
                { key: 'edit', icon: Move, label: 'Edit' },
                { key: 'connect', icon: Plus, label: 'Connect' }
              ].map(modeOption => (
                <button
                  key={modeOption.key}
                  onClick={() => setMode(modeOption.key as 'view' | 'edit' | 'connect')}
                  className={`px-3 py-1.5 text-xs font-medium flex items-center space-x-1 ${
                    mode === modeOption.key
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <modeOption.icon className="w-3 h-3" />
                  <span>{modeOption.label}</span>
                </button>
              ))}
            </div>
            
            {/* Zoom Controls */}
            <div className="flex border border-gray-300 rounded-md">
              <button
                onClick={() => handleZoom(-0.1)}
                className="px-2 py-1.5 text-gray-600 hover:bg-gray-100"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleZoom(0.1)}
                className="px-2 py-1.5 text-gray-600 hover:bg-gray-100 border-l border-gray-300"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                onClick={resetView}
                className="px-2 py-1.5 text-gray-600 hover:bg-gray-100 border-l border-gray-300"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
            
            <button
              onClick={exportMap}
              className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              <Download className="w-3 h-3 mr-1" />
              Export
            </button>
          </div>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={800}
          height={500}
          className="w-full h-96 cursor-pointer"
          onClick={handleCanvasClick}
        />
        
        {/* Mode Indicator */}
        {mode !== 'view' && (
          <div className="absolute top-4 left-4 px-3 py-1 bg-blue-100 text-blue-800 text-xs font-medium rounded-md">
            {mode === 'connect' && connectingFrom 
              ? 'Click target atom to create link'
              : mode === 'connect' 
              ? 'Click source atom to start linking'
              : 'Drag atoms to reposition'
            }
          </div>
        )}
        
        {/* Zoom Level */}
        <div className="absolute bottom-4 right-4 px-2 py-1 bg-black bg-opacity-75 text-white text-xs rounded">
          {Math.round(zoom * 100)}%
        </div>
      </div>

      {/* Settings Panel */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={settings.showLabels}
              onChange={(e) => setSettings(prev => ({ ...prev, showLabels: e.target.checked }))}
              className="rounded"
            />
            <span>Show Labels</span>
          </label>
          
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={settings.showStrength}
              onChange={(e) => setSettings(prev => ({ ...prev, showStrength: e.target.checked }))}
              className="rounded"
            />
            <span>Show Strength</span>
          </label>
          
          <select
            value={settings.nodeSize}
            onChange={(e) => setSettings(prev => ({ ...prev, nodeSize: e.target.value as 'small' | 'medium' | 'large' }))}
            className="text-xs border border-gray-300 rounded px-2 py-1"
          >
            <option value="small">Small Nodes</option>
            <option value="medium">Medium Nodes</option>
            <option value="large">Large Nodes</option>
          </select>
          
          <select
            value={settings.linkStyle}
            onChange={(e) => setSettings(prev => ({ ...prev, linkStyle: e.target.value as 'straight' | 'curved' }))}
            className="text-xs border border-gray-300 rounded px-2 py-1"
          >
            <option value="straight">Straight Links</option>
            <option value="curved">Curved Links</option>
          </select>
        </div>
      </div>
    </div>
  );
}
