document.addEventListener('DOMContentLoaded', () => {
    verifyDataset();
    setupEventListeners();
});

let currentDatasetId = null;

function getDatasetIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('dataset');
}

async function verifyDataset() {
    try {
        currentDatasetId = getDatasetIdFromUrl();
        
        if (!currentDatasetId) {
            showError('No dataset selected');
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = '/index.html';
            return;
        }
        
        const response = await fetch(`/datasets/${currentDatasetId}/verify`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Verification failed');
        }

        const result = await response.json();
        displayVerification(result);

    } catch (error) {
        showError('Error verifying dataset: ' + error.message);
    } finally {
        hideSpinner();
    }
}

function displayVerification(result) {
    document.getElementById('verificationResult').style.display = 'block';
    
    const isAuthentic = result.is_authentic;
    
    // Update status card
    const statusIcon = document.getElementById('statusIcon');
    const statusTitle = document.getElementById('statusTitle');
    const statusMessage = document.getElementById('statusMessage');
    const statusCard = document.getElementById('statusCard');
    
    if (isAuthentic) {
        statusIcon.innerHTML = '✓';
        statusIcon.className = 'status-icon authentic';
        statusTitle.textContent = 'AUTHENTIC';
        statusMessage.textContent = 'Dataset is original and has not been tampered with';
        statusCard.className = 'status-card authentic';
    } else {
        statusIcon.innerHTML = '⚠';
        statusIcon.className = 'status-icon modified';
        statusTitle.textContent = 'MODIFIED';
        statusMessage.textContent = result.message;
        statusCard.className = 'status-card modified';
    }
    
    // Update details
    document.getElementById('filename').textContent = result.filename;
    document.getElementById('status').textContent = result.status;
    document.getElementById('status').className = `status-badge ${result.status.toLowerCase()}`;
    
    // Hash comparison
    document.getElementById('originalHash').textContent = result.original_hash;
    document.getElementById('currentHash').textContent = result.current_hash;
    
    const hashMatch = document.getElementById('hashMatch');
    if (isAuthentic) {
        hashMatch.innerHTML = '<span class="match-indicator authentic">✓ Hashes match - Data is authentic</span>';
    } else {
        hashMatch.innerHTML = '<span class="match-indicator modified">✗ Hashes do not match - Data has been modified</span>';
    }
    
    // Timeline info
    document.getElementById('uploadDate').textContent = formatDateTime(result.upload_date);
    document.getElementById('lastModified').textContent = formatDateTime(result.last_modified);
    document.getElementById('versionCount').textContent = result.version_count;
}

function setupEventListeners() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = '/dashboard.html';
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = '/index.html';
    });

    document.getElementById('viewTimelineBtn').addEventListener('click', () => {
        window.location.href = `/timeline.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('reportBtn').addEventListener('click', () => {
        window.location.href = `/report.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('viewDatasetBtn').addEventListener('click', () => {
        window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
    });
}

function showError(message) {
    document.getElementById('errorState').style.display = 'block';
    document.getElementById('errorMessage').textContent = message;
}

function hideSpinner() {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) {
        spinner.style.display = 'none';
    }
}

function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    try {
        let normalizedDateString = dateString;
        if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
            if (dateString.includes('-') && (dateString.includes('T') || dateString.includes(' '))) {
                normalizedDateString = dateString.replace(' ', 'T') + 'Z';
            }
        }
        
        const date = new Date(normalizedDateString);
        if (isNaN(date.getTime())) return dateString;
        
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });
    } catch (e) {
        return dateString;
    }
}
