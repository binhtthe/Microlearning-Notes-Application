"use client";

import React from 'react';
import Link from 'next/link';
import { Card } from '../ui/Card';

interface Atom {
  id: number;
  content: string;
}

interface ReviewCardProps {
  atoms: Atom[];
  onStartReview: () => void;
  onAtomPress: (atomId: number) => void;
}

export function ReviewCard({ atoms, onStartReview, onAtomPress }: ReviewCardProps) {
  return (
    <Card className="mb-6">
      <div className="p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Today's Review</h2>
          <span className="px-3 py-1 bg-blue-100 text-blue-600 rounded-full text-sm font-medium">
            {atoms.length} atoms
          </span>
        </div>
        
        {atoms.length === 0 ? (
          <p className="text-center text-gray-500 italic py-6">
            Great job! You've completed all your reviews for today.
          </p>
        ) : (
          <>
            <div className="space-y-2 mb-4">
              {atoms.map((atom) => (
                <div 
                  key={atom.id} 
                  className="flex items-center p-3 border-b border-gray-100 hover:bg-gray-50 rounded cursor-pointer transition-colors"
                  onClick={() => onAtomPress(atom.id)}
                >
                  <i className="fas fa-bolt text-blue-500 mr-3"></i>
                  <p className="flex-1 line-clamp-2">{atom.content}</p>
                  <i className="fas fa-chevron-right text-gray-400"></i>
                </div>
              ))}
            </div>
            
            <button 
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
              onClick={onStartReview}
            >
              Start Review Session
            </button>
          </>
        )}
      </div>
    </Card>
  );
}
