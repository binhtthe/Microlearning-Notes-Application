"use client";

import React, { createContext, useContext, useState } from 'react';
import { ExtractedAtom } from '../types/atom';
import { LevelResult, AtomReviewResult } from '../types/reviewSession';
import { reviewService, ReviewAtom } from '../services/reviewService';
import { getCurrentUserId } from '../utils/auth';

interface ReviewSessionState {
  sessionId: string | null;
  atoms: ExtractedAtom[];
  currentAtomIndex: number;
  atomResults: Map<string, AtomReviewResult>;
  levelResults: Map<string, LevelResult[]>; // atomId -> level results
  isLoading: boolean;
  error: string | null;
}

interface ReviewSessionContextType {
  state: ReviewSessionState;
  actions: {
    initializeSession: (sessionId?: string) => Promise<void>;
    setCurrentAtom: (atomId: string) => void;
    addLevelResult: (atomId: string, result: LevelResult) => void;
    completeAtom: (atomId: string, result: AtomReviewResult) => void;
    getNextAtom: (currentAtomId: string) => ExtractedAtom | null;
    getCurrentAtom: () => ExtractedAtom | null;
    getAtomLevelResults: (atomId: string) => LevelResult[];
    clearSession: () => void;
  };
}

const ReviewSessionContext = createContext<ReviewSessionContextType | undefined>(undefined);

export function useReviewSession() {
  const context = useContext(ReviewSessionContext);
  if (context === undefined) {
    throw new Error('useReviewSession must be used within a ReviewSessionProvider');
  }
  return context;
}

interface ReviewSessionProviderProps {
  children: React.ReactNode;
}

export function ReviewSessionProvider({ children }: ReviewSessionProviderProps) {
  const [state, setState] = useState<ReviewSessionState>({
    sessionId: null,
    atoms: [],
    currentAtomIndex: 0,
    atomResults: new Map(),
    levelResults: new Map(),
    isLoading: false,
    error: null,
  });

  // Convert ReviewAtom to ExtractedAtom
  const convertReviewAtomToExtractedAtom = (reviewAtom: ReviewAtom): ExtractedAtom => {
    return {
      atomId: reviewAtom.AtomId || '',
      title: reviewAtom.Title || 'Untitled Atom',
      content: reviewAtom.Content || '',
      tags: reviewAtom.Tags || [],
      source: `Note ${reviewAtom.NoteId || 'Unknown'}`,
      difficulty: Math.round((reviewAtom.DifficultyScore || 0.5) * 5),
      masteryLevel: Math.round((reviewAtom.EaseFactor || 2.5) * 20),
      lastReviewed: reviewAtom.LastReviewDate || null,
      nextReview: reviewAtom.NextReviewDate || null,
      reviewCount: reviewAtom.ReviewCount || 0
    };
  };

  const initializeSession = async (existingSessionId?: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const userId = getCurrentUserId();
      let sessionId = existingSessionId;
      let atoms: ExtractedAtom[] = [];

      if (sessionId) {
        // Load existing session
        console.log('Loading existing session:', sessionId);
        const metadata = await reviewService.getDueReviewsWithMetadata(userId);
        
        if (metadata && metadata.DueAtoms.length > 0) {
          atoms = metadata.DueAtoms.map(convertReviewAtomToExtractedAtom);
        }
      } else {
        // Start new session
        console.log('Starting new review session...');
        const sessionData = await reviewService.startReviewSession(userId, 20);
        sessionId = sessionData.sessionId;

        if (sessionData.atomsToReview && sessionData.atomsToReview.length > 0) {
          atoms = (sessionData.atomsToReview as unknown as ReviewAtom[]).map((atom, index) => ({
            atomId: atom.AtomId || `atom-${index}`,
            title: atom.Content?.substring(0, 50) + '...' || 'Untitled Atom',
            content: atom.Content || '',
            tags: atom.Tags || [],
            source: `Note ${atom.NoteId || 'Unknown'}`,
            difficulty: Math.round((atom.DifficultyScore || 0.5) * 5),
            masteryLevel: Math.round((atom.EaseFactor || 2.5) * 20),
            lastReviewed: atom.LastReviewDate || null,
            nextReview: atom.NextReviewDate || null,
            reviewCount: atom.ReviewCount || 0
          }));
        } else {
          // Fallback to due atoms
          const metadata = await reviewService.getDueReviewsWithMetadata(userId);
          if (metadata && metadata.DueAtoms.length > 0) {
            atoms = metadata.DueAtoms.map(convertReviewAtomToExtractedAtom);
          }
        }
      }

      setState(prev => ({
        ...prev,
        sessionId,
        atoms,
        isLoading: false,
        error: null
      }));

    } catch (error) {
      console.error('Error initializing session:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: 'Failed to initialize session'
      }));
    }
  };

  const setCurrentAtom = (atomId: string) => {
    setState(prev => {
      const atomIndex = prev.atoms.findIndex(atom => atom.atomId === atomId);
      return {
        ...prev,
        currentAtomIndex: atomIndex >= 0 ? atomIndex : prev.currentAtomIndex
      };
    });
  };

  const addLevelResult = (atomId: string, result: LevelResult) => {
    setState(prev => {
      const newLevelResults = new Map(prev.levelResults);
      const existingResults = newLevelResults.get(atomId) || [];
      
      // Replace result for the same level or add new one
      const updatedResults = existingResults.filter(r => r.level !== result.level);
      updatedResults.push(result);
      
      newLevelResults.set(atomId, updatedResults);

      return {
        ...prev,
        levelResults: newLevelResults
      };
    });

    // Submit to backend if we have a session ID
    if (state.sessionId) {
      reviewService.submitLevelResult(state.sessionId, atomId, result.level, result)
        .catch(error => console.error('Error submitting level result:', error));
    }
  };

  const completeAtom = (atomId: string, result: AtomReviewResult) => {
    setState(prev => {
      const newAtomResults = new Map(prev.atomResults);
      newAtomResults.set(atomId, result);

      return {
        ...prev,
        atomResults: newAtomResults
      };
    });
  };

  const getNextAtom = (currentAtomId: string): ExtractedAtom | null => {
    const currentIndex = state.atoms.findIndex(atom => atom.atomId === currentAtomId);
    const nextIndex = currentIndex + 1;
    
    if (nextIndex < state.atoms.length) {
      return state.atoms[nextIndex];
    }
    
    return null;
  };

  const getCurrentAtom = (): ExtractedAtom | null => {
    if (state.currentAtomIndex >= 0 && state.currentAtomIndex < state.atoms.length) {
      return state.atoms[state.currentAtomIndex];
    }
    return null;
  };

  const getAtomLevelResults = (atomId: string): LevelResult[] => {
    return state.levelResults.get(atomId) || [];
  };

  const clearSession = () => {
    setState({
      sessionId: null,
      atoms: [],
      currentAtomIndex: 0,
      atomResults: new Map(),
      levelResults: new Map(),
      isLoading: false,
      error: null,
    });
  };

  const actions = {
    initializeSession,
    setCurrentAtom,
    addLevelResult,
    completeAtom,
    getNextAtom,
    getCurrentAtom,
    getAtomLevelResults,
    clearSession,
  };

  return (
    <ReviewSessionContext.Provider value={{ state, actions }}>
      {children}
    </ReviewSessionContext.Provider>
  );
}
