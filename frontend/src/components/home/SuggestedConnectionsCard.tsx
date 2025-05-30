"use client";

import React from 'react';
import { Card } from '../ui/Card';

interface Connection {
  id: number;
  title: string;
  confidence: number;
}

interface SuggestedConnectionsCardProps {
  connections: Connection[];
  onConnectionPress: (connectionId: number) => void;
}

export function SuggestedConnectionsCard({ 
  connections, 
  onConnectionPress 
}: SuggestedConnectionsCardProps) {
  return (
    <Card className="mb-6">
      <div className="p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Suggested Connections</h2>
          <Link href="/knowledge-graph" className="text-blue-600 text-sm hover:underline">
            View all
          </Link>
        </div>
        
        {connections.length === 0 ? (
          <p className="text-center text-gray-500 italic py-6">
            No suggested connections at the moment.
          </p>
        ) : (
          <div className="space-y-2">
            {connections.map((connection) => (
              <div 
                key={connection.id} 
                className="flex items-center p-3 border-b border-gray-100 hover:bg-gray-50 rounded cursor-pointer transition-colors"
                onClick={() => onConnectionPress(connection.id)}
              >
                <i className="fas fa-link text-purple-500 mr-3"></i>
                <div className="flex-1">
                  <p className="font-medium">{connection.title}</p>
                  <p className="text-sm text-gray-500">Confidence: {connection.confidence}%</p>
                </div>
                <i className="fas fa-chevron-right text-gray-400"></i>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

// Add missing import at the top
import Link from 'next/link';
