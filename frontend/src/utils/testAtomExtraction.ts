import { atomService } from '@/services/atomService';

/**
 * Test function to verify the atom extraction API integration
 */
export async function testAtomExtraction() {
  const testContent = `
Machine Learning is a subset of artificial intelligence (AI) that provides systems the ability to automatically learn and improve from experience without being explicitly programmed.

Neural Networks are computing systems inspired by biological neural networks. They consist of interconnected nodes (neurons) that process information using a connectionist approach to computation.

Deep Learning is a subset of machine learning that uses neural networks with multiple layers (deep neural networks) to model and understand complex patterns in data.

Supervised Learning is a type of machine learning where the algorithm learns from labeled training data to make predictions or decisions without being explicitly programmed for the task.
  `.trim();

  try {
    console.log('Testing atom extraction with sample content...');
    
    const response = await atomService.extractAtoms({
      userId: 'test-user-123',
      noteId: 'test-note-' + Date.now(),
      content: testContent,
      // Let backend calculate optimal chunk size and overlap based on content length
    });

    console.log('API Response:', response);

    if (response.success) {
      const uiAtoms = atomService.transformAtomsForUI(response.extractedAtoms || []);
      console.log('Transformed UI Atoms:', uiAtoms);
      return {
        success: true,
        atomsCount: uiAtoms.length,
        atoms: uiAtoms,
        apiResponse: response,
      };
    } else {
      console.error('API returned error:', response.error);
      return {
        success: false,
        error: response.error,
      };
    }
  } catch (error) {
    console.error('Test failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Test function for fallback extraction
 */
export function testFallbackExtraction() {
  const testContent = `
Machine Learning is a subset of artificial intelligence (AI) that provides systems the ability to automatically learn and improve from experience without being explicitly programmed.

Neural Networks are computing systems inspired by biological neural networks. They consist of interconnected nodes (neurons) that process information using a connectionist approach to computation.
  `.trim();

  try {
    console.log('Testing fallback extraction...');
    const fallbackAtoms = atomService.generateFallbackAtoms(testContent);
    console.log('Fallback atoms:', fallbackAtoms);
    
    return {
      success: true,
      atomsCount: fallbackAtoms.length,
      atoms: fallbackAtoms,
    };
  } catch (error) {
    console.error('Fallback test failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
