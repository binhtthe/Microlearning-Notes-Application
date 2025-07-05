// Script to check atoms in database
const API_URL = 'http://localhost:3000/api';

async function checkAtoms() {
    try {
        console.log('🔍 Checking atoms in database...');
        
        // First, let's try to get all atoms
        const response = await fetch(`${API_URL}/atoms?userId=test-user`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        console.log('📡 Response status:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Error response:', errorText);
            return;
        }

        const data = await response.json();
        console.log('✅ Atoms data:', data);
        
        if (data.atoms && data.atoms.length > 0) {
            console.log('📝 Found atoms:');
            data.atoms.forEach((atom, index) => {
                console.log(`${index + 1}. ID: ${atom.AtomId || atom.atomId}`);
                console.log(`   Title: ${atom.Title || atom.title}`);
                console.log(`   Content: ${(atom.Content || atom.content || '').substring(0, 50)}...`);
                console.log('---');
            });
            
            // Test the first atom
            const firstAtom = data.atoms[0];
            const atomId = firstAtom.AtomId || firstAtom.atomId;
            console.log(`🧪 Testing first atom with ID: ${atomId}`);
            
            const singleResponse = await fetch(`${API_URL}/atoms/${atomId}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                },
            });
            
            if (singleResponse.ok) {
                const singleData = await singleResponse.json();
                console.log('✅ Single atom data:', singleData);
            } else {
                console.error('❌ Failed to get single atom');
            }
        } else {
            console.log('📭 No atoms found in database');
        }
        
    } catch (error) {
        console.error('❌ Error:', error);
    }
}

// Run the check
checkAtoms(); 