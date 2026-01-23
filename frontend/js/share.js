document.addEventListener('DOMContentLoaded', () => {
    loadShares();
    setupEventListeners();
});

let currentDatasetId = null;

function getDatasetIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('dataset');
}

async function loadShares() {
    currentDatasetId = getDatasetIdFromUrl();
    if (!currentDatasetId) {
        window.location.href = '/dashboard.html';
        return;
    }

    try {
        const token = localStorage.getItem('token');
        
        // Load dataset info to show name
        const datasetRes = await fetch(`/datasets/${currentDatasetId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!datasetRes.ok) throw new Error('Failed to load dataset');
        const dataset = await datasetRes.json();
        document.getElementById('datasetName').textContent = dataset.original_filename;

        // Load current shares
        const sharesRes = await fetch(`/datasets/${currentDatasetId}/shares`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (!sharesRes.ok) throw new Error('Failed to load shares');
        const shares = await sharesRes.json();
        displayShares(shares);

    } catch (error) {
        console.error(error);
        alert('Error: ' + error.message);
    }
}

function displayShares(shares) {
    const list = document.getElementById('sharesList');
    if (shares.length === 0) {
        list.innerHTML = '<p style="color: #999; font-style: italic;">Not shared with anyone yet.</p>';
        return;
    }

    list.innerHTML = shares.map(share => `
        <div class="share-item">
            <div class="share-info">
                <span class="share-email">${share.email}</span>
                <span class="share-level">${share.access_level === 'edit' ? 'Can Edit' : 'View Only'}</span>
            </div>
            <button class="btn btn-remove" onclick="removeAccess('${share.email}')">Remove</button>
        </div>
    `).join('');
}

async function removeAccess(email) {
    if (!confirm(`Remove access for ${email}?`)) return;

    try {
        const token = localStorage.getItem('token');
        const res = await fetch(`/datasets/${currentDatasetId}/share/${email}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!res.ok) throw new Error('Failed to remove access');
        loadShares();
    } catch (error) {
        alert(error.message);
    }
}

function setupEventListeners() {
    const shareForm = document.getElementById('shareForm');
    shareForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const access_level = document.getElementById('accessLevel').value;
        const statusMsg = document.getElementById('statusMessage');

        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`/datasets/${currentDatasetId}/share`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email, access_level })
            });

            const result = await res.json();
            if (!res.ok) throw new Error(result.detail || 'Failed to share');

            statusMsg.textContent = result.message;
            statusMsg.style.display = 'block';
            statusMsg.style.backgroundColor = '#d4edda';
            statusMsg.style.color = '#155724';
            
            document.getElementById('email').value = '';
            loadShares();

            setTimeout(() => { statusMsg.style.display = 'none'; }, 3000);

        } catch (error) {
            statusMsg.textContent = error.message;
            statusMsg.style.display = 'block';
            statusMsg.style.backgroundColor = '#f8d7da';
            statusMsg.style.color = '#721c24';
        }
    });

    document.getElementById('dashboardBtn').addEventListener('click', () => {
        window.location.href = '/dashboard.html';
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = '/index.html';
    });
}
