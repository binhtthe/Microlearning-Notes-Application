// Test script for Atom API
const API_URL = 'http://localhost:3000/api';

async function testGetAtom(atomId) {
    try {
        console.log('🚀 Testing atom API for ID:', atomId);
        
        const response = await fetch(`${API_URL}/atoms/${atomId}`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        console.log('📡 Response status:', response.status);
        console.log('📡 Response headers:', Object.fromEntries(response.headers.entries()));

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Error response:', errorText);
            return null;
        }

        const data = await response.json();
        console.log('✅ Response data:', data);
        console.log('🔍 Response keys:', Object.keys(data));
        
        return data;
    } catch (error) {
        console.error('❌ Error:', error);
        return null;
    }
}

// Test with a sample atom ID
const testAtomId = 'your-atom-id-here'; // Replace with actual atom ID
testGetAtom(testAtomId); 