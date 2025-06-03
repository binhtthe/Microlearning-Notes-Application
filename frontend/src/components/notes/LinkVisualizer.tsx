"use client";

import { useEffect, useRef } from 'react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
}

interface Link {
  source: string;
  target: string;
  strength: number;
  type: 'new-old' | 'new-new';
}

interface LinkVisualizerProps {
  atoms: Atom[];
  links: Link[];
}

export default function LinkVisualizer({ atoms, links }: LinkVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || atoms.length < 2) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Calculate positions for atoms in a circle
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(canvas.width, canvas.height) / 3;
    const nodeRadius = 20;

    const positions: Record<string, { x: number; y: number }> = {};
    
    atoms.forEach((atom, index) => {
      const angle = (index / atoms.length) * 2 * Math.PI;
      positions[atom.id] = {
        x: centerX + Math.cos(angle) * radius,
        y: centerY + Math.sin(angle) * radius
      };
    });

    // Draw links
    links.forEach(link => {
      const sourcePos = positions[link.source];
      const targetPos = positions[link.target];
      
      if (!sourcePos || !targetPos) return;

      // Calculate direction vector
      const dx = targetPos.x - sourcePos.x;
      const dy = targetPos.y - sourcePos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      // Normalize
      const nx = dx / distance;
      const ny = dy / distance;
      
      // Start and end points (accounting for radius)
      const startX = sourcePos.x + nx * nodeRadius;
      const startY = sourcePos.y + ny * nodeRadius;
      const endX = targetPos.x - nx * nodeRadius;
      const endY = targetPos.y - ny * nodeRadius;

      // Draw line
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      
      // Style based on link type and strength
      const lineWidth = Math.max(1, (link.strength / 100) * 5);
      ctx.lineWidth = lineWidth;
      
      if (link.type === 'new-old') {
        ctx.strokeStyle = `rgba(59, 130, 246, ${0.3 + (link.strength / 100) * 0.7})`;  // Blue
      } else {
        ctx.strokeStyle = `rgba(139, 92, 246, ${0.3 + (link.strength / 100) * 0.7})`;  // Purple
      }
      
      ctx.stroke();
      
      // Draw arrow
      const arrowSize = Math.max(5, lineWidth * 2);
      const angle = Math.atan2(endY - startY, endX - startX);
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle - Math.PI / 6),
        endY - arrowSize * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle + Math.PI / 6),
        endY - arrowSize * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fill();
    });

    // Draw atoms
    atoms.forEach(atom => {
      const pos = positions[atom.id];
      if (!pos) return;

      // Draw circle
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, nodeRadius, 0, 2 * Math.PI);
      
      // Color based on importance
      const hue = (atom.importance / 5) * 120; // Red to green
      ctx.fillStyle = `hsl(${hue}, 70%, 60%)`;
      ctx.fill();
      
      // Border
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Text label
      ctx.fillStyle = '#333';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      const label = atom.content.length > 15 
        ? atom.content.substring(0, 15) + '...' 
        : atom.content;
      ctx.fillText(label, pos.x, pos.y + nodeRadius + 15);
    });

  }, [atoms, links]);

  return (
    <div className="w-full h-full bg-gray-100 rounded-lg overflow-hidden">
      {atoms.length < 2 ? (
        <div className="flex items-center justify-center h-full text-gray-500">
          At least two atoms are needed to visualize links
        </div>
      ) : (
        <canvas 
          ref={canvasRef} 
          className="w-full h-full"
        />
      )}
    </div>
  );
}
