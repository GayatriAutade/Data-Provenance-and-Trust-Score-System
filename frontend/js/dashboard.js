document.addEventListener('DOMContentLoaded', () => {
    loadDatasets();
    setupEventListeners();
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
        emptyState.style.display = 'block';
        return;
    }
    
    emptyState.style.display = 'none';
    container.innerHTML = datasets.map(dataset => `
        <div class="dataset-card">
            <div class="dataset-info">
                <h3>${escapeHtml(dataset.original_filename)}</h3>
                <p class="dataset-size">Size: ${formatFileSize(dataset.file_size)}</p>
                <p class="dataset-date">Uploaded: ${formatDate(dataset.upload_date)}</p>
                <p class="dataset-role">Access: <strong>${dataset.access_level}</strong></p>
                <p class="dataset-hash">Hash: ${dataset.file_hash.substring(0, 16)}...</p>
            </div>
            <div class="dataset-actions">
                ${(dataset.is_owner || dataset.access_level === 'edit') ? `<button class="btn btn-small" onclick="editDataset(${dataset.id})">Edit</button>` : ''}
                <button class="btn btn-small" onclick="verifyDataset(${dataset.id})">Verify</button>
                <button class="btn btn-small btn-trust" onclick="viewTrustScore(${dataset.id})">Trust Score</button>
                <button class="btn btn-small btn-report" onclick="viewReport(${dataset.id})" style="background-color: #243b7a; color: white;">Report</button>
                <button class="btn btn-small" onclick="viewTimeline(${dataset.id})">Timeline</button>
                ${dataset.is_owner ? `<button class="btn btn-small btn-share" onclick="shareDataset(${dataset.id})" style="background-color: #4a90e2; color: white;">Share</button>` : ''}
                ${dataset.is_owner ? `<button class="btn btn-small btn-danger" onclick="deleteDataset(${dataset.id})">Delete</button>` : ''}
            </div>
        </div>
    `).join('');
}

function shareDataset(datasetId) {
    window.location.href = `/share.html?dataset=${datasetId}`;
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
    
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = 'upload.html';
        });
    }
}

function showEmptyState() {
    document.getElementById('datasetsContainer').innerHTML = '';
    document.getElementById('emptyState').style.display = 'block';
}

function hideSpinner() {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) {
        spinner.style.display = 'none';
    }
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    try {
        let normalizedDateString = dateString;
        if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
            if (dateString.includes('-') && (dateString.includes('T') || dateString.includes(' '))) {
                normalizedDateString = dateString.replace(' ', 'T') + 'Z';
            }
        }
        const date = new Date(normalizedDateString);
        return isNaN(date.getTime()) ? dateString : date.toLocaleString();
    } catch (e) {
        return dateString;
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
