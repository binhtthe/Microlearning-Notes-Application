"use client";

import React from 'react';
import { useRouter } from 'next/navigation';
import { HomeStatsSection } from '../../components/home/HomeStatsSection';
import { ReviewCard } from '../../components/home/ReviewCard';
import { SuggestedConnectionsCard } from '../../components/home/SuggestedConnectionsCard';

export default function Dashboard() {
  const router = useRouter();
  
  // Mock data for today's review
  const todaysReviewAtoms = [
    { id: 1, content: "Photosynthesis is the process by which plants convert light into chemical energy" },
    { id: 2, content: "Inflation is a state of continuous increase in the general price level of the economy" },
    { id: 3, content: "React Native uses a virtual DOM to improve performance" },
  ];
  
  // Mock data for knowledge stats
  const knowledgeStats = {
    optimalStudyTime: "7:30 AM",
    atomsCreated: 247,
    retentionRate: 83,
    knowledgeHealth: 78
  };
  
  // Mock data for suggested connections
  const suggestedConnections = [
    { id: 1, title: "Marketing ROI and Attribution Models", confidence: 87 },
    { id: 2, title: "Supply-Demand and Inflation", confidence: 92 },
  ];

  // Handle atom press
  const handleAtomPress = (atomId: number) => {
    console.log(`Atom pressed: ${atomId}`);
    // Navigate to atom detail screen
    // router.push(`/atom/${atomId}`);
  };

  // Handle start review session
  const handleStartReview = () => {
    console.log('Start review session');
    // Navigate to review session screen
    router.push('/review');
  };

  // Handle connection press
  const handleConnectionPress = (connectionId: number) => {
    console.log(`Connection pressed: ${connectionId}`);
    // Navigate to connection detail screen
    // router.push(`/connection/${connectionId}`);
  };

  return (
    <div className="container mx-auto px-4 py-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">NoteSprint</h1>
          <p className="text-gray-600">Your Knowledge Dashboard</p>
        </div>
        <button 
          className="p-2 rounded-full hover:bg-gray-100"
          onClick={() => router.push('/profile')}
        >
          <i className="fas fa-user-circle text-2xl text-blue-500"></i>
        </button>
      </div>

      {/* Stats Section */}
      <HomeStatsSection 
        optimalStudyTime={knowledgeStats.optimalStudyTime}
        atomsCreated={knowledgeStats.atomsCreated}
        retentionRate={knowledgeStats.retentionRate}
        knowledgeHealth={knowledgeStats.knowledgeHealth}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's Review Card */}
        <div>
          <ReviewCard 
            atoms={todaysReviewAtoms} 
            onStartReview={handleStartReview} 
            onAtomPress={handleAtomPress}
          />
        </div>

        {/* Suggested Connections Card */}
        <div>
          <SuggestedConnectionsCard 
            connections={suggestedConnections} 
            onConnectionPress={handleConnectionPress}
          />
        </div>
      </div>
    </div>
  );
}
