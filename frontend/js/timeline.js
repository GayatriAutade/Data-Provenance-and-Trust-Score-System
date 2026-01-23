document.addEventListener('DOMContentLoaded', () => {
    loadTimeline();
    setupEventListeners();
});

let currentDatasetId = null;

function getDatasetIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('dataset');
}

async function loadTimeline() {
    try {
        currentDatasetId = getDatasetIdFromUrl();
        
        if (!currentDatasetId) {
            alert('No dataset selected');
            window.location.href = '/dashboard.html';
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = '/index.html';
            return;
        }
        
        // Load dataset info
        const datasetResponse = await fetch(`/datasets/${currentDatasetId}`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!datasetResponse.ok) {
            throw new Error('Failed to load dataset');
        }

        const dataset = await datasetResponse.json();
        document.getElementById('datasetName').textContent = dataset.original_filename;
        document.getElementById('datasetInfo').textContent = `Uploaded: ${formatDateTime(dataset.upload_date)} | Size: ${formatFileSize(dataset.file_size)} | Hash: ${dataset.file_hash.substring(0, 16)}...`;

        // Load versions
        const versionsResponse = await fetch(`/datasets/${currentDatasetId}/versions`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!versionsResponse.ok) {
            throw new Error('Failed to load versions');
        }

        const versions = await versionsResponse.json();
        displayTimeline(versions);

    } catch (error) {
        alert('Error: ' + error.message);
        window.location.href = '/dashboard.html';
    }
}

function displayTimeline(versions) {
    const timelineContent = document.getElementById('timelineContent');
    const emptyState = document.getElementById('emptyState');

    if (versions.length === 0) {
        timelineContent.innerHTML = '';
        emptyState.style.display = 'block';
        return;
    }

    emptyState.style.display = 'none';
    
    timelineContent.innerHTML = versions.map((version, index) => `
        <div class="timeline-entry">
            <div class="timeline-marker"></div>
            <div class="timeline-content">
                <div class="version-header">
                    <h3>Version ${version.version_number}</h3>
                    <span class="timestamp">${formatDateTime(version.created_at)}</span>
                </div>
                <p class="change-description">${escapeHtml(version.change_description)}</p>
                <p class="meta">Modified by User ID: ${version.created_by}</p>
            </div>
        </div>
    `).join('');
}

function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    try {
        // If the date string doesn't have a timezone indicator, treat it as UTC
        let normalizedDateString = dateString;
        if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
            // Check if it's an ISO-like string (has T or looks like YYYY-MM-DD HH:MM:SS)
            if (dateString.includes('-') && (dateString.includes('T') || dateString.includes(' '))) {
                normalizedDateString = dateString.replace(' ', 'T') + 'Z';
            }
        }
        
        const date = new Date(normalizedDateString);
        // Check if date is valid
        if (isNaN(date.getTime())) return dateString;
        
        // Format: Jan 21, 2026, 12:30:45 PM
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

function setupEventListeners() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('reportBtn').addEventListener('click', () => {
        window.location.href = `/report.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('dashboardBtn').addEventListener('click', () => {
        window.location.href = '/dashboard.html';
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = '/index.html';
    });
}

function editDataset() {
    window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
