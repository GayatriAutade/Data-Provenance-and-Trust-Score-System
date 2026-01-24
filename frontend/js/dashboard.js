document.addEventListener('DOMContentLoaded', () => {
    loadDatasets();
    setupEventListeners();
    loadUserEmail();
});

async function loadDatasets() {
    try {
        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = 'index.html';
            return;
        }
        
        const response = await fetch('/datasets/my-datasets', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            
            if (response.status === 401) {
                window.location.href = 'index.html';
                return;
            }
            throw new Error('Failed to load datasets');
        }
        
        const datasets = await response.json();
        displayDatasets(datasets);
        
    } catch (error) {
        showEmptyState();
    } finally {
        hideSpinner();
    }
}

function displayDatasets(datasets) {
    const container = document.getElementById('datasetsContainer');
    const emptyState = document.getElementById('emptyState');
    
    if (datasets.length === 0) {
        container.innerHTML = '';
        container.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }
    
    container.style.display = 'grid';
    emptyState.style.display = 'none';
    container.innerHTML = datasets.map(dataset => `
        <div class="dataset-card">
            <div class="dataset-info">
                <h3>${escapeHtml(dataset.original_filename)}</h3>
                <p class="dataset-size">Size: ${formatFileSize(dataset.file_size)}</p>
                <p class="dataset-date">Uploaded: ${formatDateTime(dataset.upload_date)}</p>
                <p class="dataset-role">Access: <strong>${dataset.access_level}</strong></p>
                <p class="dataset-hash">Hash: ${dataset.file_hash.substring(0, 16)}...</p>
            </div>
            <div class="dataset-actions">
                <button class="btn btn-primary" onclick="viewDatasetDetails(${dataset.id})">
                    ${dataset.is_owner ? 'Manage Dataset' : 'View Dataset'}
                </button>
            </div>
        </div>
    `).join('');
}

function viewDatasetDetails(datasetId) {
    window.location.href = `/dataset.html?dataset=${datasetId}`;
}

function editDataset(datasetId) {
    window.location.href = `/edit-dataset.html?dataset=${datasetId}`;
}

async function deleteDataset(datasetId) {
    if (!confirm('Are you sure you want to delete this dataset?')) {
        return;
    }
    
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/datasets/${datasetId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (!response.ok) {
            throw new Error('Delete failed');
        }
        
        alert('Dataset deleted successfully!');
        loadDatasets();
        
    } catch (error) {
        alert('Error deleting dataset: ' + error.message);
    }
}

function verifyDataset(datasetId) {
    window.location.href = `/verify-dataset.html?dataset=${datasetId}`;
}

function viewTrustScore(datasetId) {
    window.location.href = `/trust-score.html?dataset=${datasetId}`;
}

function viewReport(datasetId) {
    window.location.href = `/report.html?dataset=${datasetId}`;
}

function downloadReport(datasetId) {
    window.location.href = `/report.html?dataset=${datasetId}&download=true`;
}

function viewTimeline(datasetId) {
    window.location.href = `timeline.html?dataset=${datasetId}`;
}

function setupEventListeners() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = 'index.html';
        });
    }
    
    const uploadBtn = document.getElementById('uploadBtn');
    if (uploadBtn) {
        uploadBtn.addEventListener('click', () => {
            window.location.href = 'upload.html';
        });
    }

    const accountBtn = document.getElementById('accountBtn');
    const accountDropdown = document.getElementById('accountDropdown');
    if (accountBtn && accountDropdown) {
        accountBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            accountDropdown.style.display = accountDropdown.style.display === 'none' ? 'block' : 'none';
        });

        document.addEventListener('click', () => {
            accountDropdown.style.display = 'none';
        });
    }
}

async function loadUserEmail() {
    try {
        const token = localStorage.getItem('token');
        if (!token) return;

        const response = await fetch('/auth/me', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            const user = await response.json();
            const accountEmail = document.getElementById('accountEmail');
            if (accountEmail) {
                accountEmail.textContent = user.email;
            }
        }
    } catch (error) {
        console.error('Error loading user email:', error);
    }
}

function showEmptyState() {
    const container = document.getElementById('datasetsContainer');
    container.innerHTML = '';
    container.style.display = 'none';
    document.getElementById('emptyState').style.display = 'block';
}

function hideSpinner() {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) {
        spinner.style.display = 'none';
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
