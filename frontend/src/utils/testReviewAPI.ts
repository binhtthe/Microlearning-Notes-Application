/**
 * Test utility to verify the review API integration
 * This can be used to test the API connection and data transformation
 */

import { reviewService } from '@/services/reviewService';

export async function testReviewAPI() {
  console.log('🧪 Testing Review API Integration...');
  
  try {
    // Test 1: Get due reviews with metadata
    console.log('📡 Testing getDueReviewsWithMetadata...');
    const metadata = await reviewService.getDueReviewsWithMetadata();
    
    if (metadata) {
      console.log('✅ Successfully fetched review metadata:', {
        totalCount: metadata.TotalCount,
        atomsCount: metadata.DueAtoms.length,
        estimatedTime: metadata.EstimatedReviewTimeMinutes,
        limitReached: metadata.ReviewLimitReached,
        nextReviewTime: metadata.NextReviewTime,
        serverTime: metadata.ServerTimeUtc,
        timezone: metadata.UserTimezone
      });
      
      // Test 2: Check atom data structure
      if (metadata.DueAtoms.length > 0) {
        console.log('📋 Sample atom data:', {
          atomId: metadata.DueAtoms[0].AtomId,
          title: metadata.DueAtoms[0].Title,
          content: metadata.DueAtoms[0].Content?.substring(0, 50) + '...',
          type: metadata.DueAtoms[0].Type,
          difficulty: metadata.DueAtoms[0].DifficultyScore,
          mastery: metadata.DueAtoms[0].EaseFactor,
          reviewCount: metadata.DueAtoms[0].ReviewCount,
          tags: metadata.DueAtoms[0].Tags,
          tagsCount: metadata.DueAtoms[0].Tags?.length || 0
        });
      }
    } else {
      console.log('⚠️ No metadata returned from API');
    }
    
    // Test 3: Get scheduled atoms (converted format)
    console.log('🔄 Testing getScheduledAtoms (converted format)...');
    const atoms = await reviewService.getScheduledAtoms();
    
    console.log('✅ Successfully fetched and converted atoms:', {
      count: atoms.length,
      sampleAtom: atoms.length > 0 ? {
        id: atoms[0].atomId,
        title: atoms[0].title,
        content: atoms[0].content.substring(0, 50) + '...',
        difficulty: atoms[0].difficultyScore,
        reviewCount: atoms[0].reviewCount
      } : null
    });
    
    // Test 4: Get review stats
    console.log('📊 Testing getReviewStats...');
    const stats = await reviewService.getReviewStats();
    
    console.log('✅ Successfully fetched review stats:', stats);
    
    console.log('🎉 All API tests completed successfully!');
    return true;
    
  } catch (error) {
    console.error('❌ API test failed:', error);
    return false;
  }
}

// Helper function to run tests from browser console
export function runReviewAPITest() {
  testReviewAPI().then(success => {
    if (success) {
      console.log('✅ Review API integration is working correctly!');
    } else {
      console.log('❌ Review API integration has issues. Check the logs above.');
    }
  });
}

// Auto-run test in development mode
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
  // Make test function available globally for easy access
  (window as typeof window & { testReviewAPI: typeof runReviewAPITest }).testReviewAPI = runReviewAPITest;
  console.log('🔧 Review API test available: run testReviewAPI() in console');
}
