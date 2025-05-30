"use client";

import React from 'react';
import Link from 'next/link';
import { Card } from '../ui/Card';

interface HomeStatsSectionProps {
  optimalStudyTime: string;
  atomsCreated: number;
  retentionRate: number;
  knowledgeHealth: number;
}

export function HomeStatsSection({
  optimalStudyTime,
  atomsCreated,
  retentionRate,
  knowledgeHealth,
}: HomeStatsSectionProps) {
  // Determine health status text
  const getHealthStatus = () => {
    if (knowledgeHealth >= 80) return 'Healthy';
    if (knowledgeHealth >= 60) return 'Good';
    return 'Needs Attention';
  };

  // Determine health color
  const getHealthColor = () => {
    if (knowledgeHealth >= 80) return '#2196F3'; // Blue
    if (knowledgeHealth >= 60) return '#FFC107'; // Yellow
    return '#F44336'; // Red
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
      {/* Optimal Study Time Card */}
      <Card className="bg-blue-500 text-white p-4">
        <div className="flex items-center">
          <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center mr-3">
            <i className="fas fa-clock text-white"></i>
          </div>
          <div>
            <h3 className="text-sm font-medium">Peak Study Time</h3>
            <p className="text-lg font-semibold">{optimalStudyTime}</p>
          </div>
        </div>
      </Card>

      {/* Atoms Created Card */}
      <Card className="p-4">
        <div className="text-center">
          <h3 className="text-sm text-gray-600">Atoms</h3>
          <p className="text-2xl font-bold text-blue-500">{atomsCreated}</p>
        </div>
      </Card>

      {/* Retention Rate Card */}
      <Card className="p-4">
        <div className="text-center">
          <h3 className="text-sm text-gray-600">Retention</h3>
          <p className="text-2xl font-bold text-blue-500">{retentionRate}%</p>
        </div>
      </Card>

      {/* Knowledge Health Card */}
      <Card className="p-4">
        <div>
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-sm text-gray-600">Knowledge Health</h3>
            <span className="text-sm font-semibold" style={{ color: getHealthColor() }}>
              {knowledgeHealth}%
            </span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div 
              className="h-full rounded-full" 
              style={{ 
                width: `${knowledgeHealth}%`, 
                backgroundColor: getHealthColor() 
              }}
            ></div>
          </div>
          <p className="text-xs text-gray-500 mt-1 text-right">{getHealthStatus()}</p>
        </div>
      </Card>
    </div>
  );
}
