document.addEventListener('DOMContentLoaded', () => {
    loadDatasetDetails();
    setupEventListeners();
});

let currentDatasetId = null;
let datasetInfo = null;

function getDatasetIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('dataset');
}

async function loadDatasetDetails() {
    currentDatasetId = getDatasetIdFromUrl();
    if (!currentDatasetId) {
        window.location.href = '/dashboard.html';
        return;
    }

    try {
        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = '/index.html';
            return;
        }

        const response = await fetch(`/datasets/${currentDatasetId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) {
            if (response.status === 403 || response.status === 404) {
                alert('Access denied or dataset not found');
                window.location.href = '/dashboard.html';
                return;
            }
            throw new Error('Failed to load dataset');
        }

        datasetInfo = await response.json();
        renderPage();

    } catch (error) {
        alert('Error: ' + error.message);
        window.location.href = '/dashboard.html';
    }
}

function renderPage() {
    document.getElementById('loadingState').style.display = 'none';
    document.getElementById('detailsContent').style.display = 'block';

    const nameEl = document.getElementById('datasetName');
    const badgeEl = document.getElementById('accessBadge');
    const metaEl = document.getElementById('datasetMeta');
    const grid = document.getElementById('actionGrid');

    nameEl.textContent = datasetInfo.original_filename;
    badgeEl.textContent = datasetInfo.access_level === 'owner' ? 'Owner' : 'Collaborator';
    badgeEl.className = `access-badge badge-${datasetInfo.access_level === 'owner' ? 'owner' : (datasetInfo.access_level === 'edit' ? 'edit' : 'view')}`;
    
    metaEl.textContent = `Uploaded on ${formatDateTime(datasetInfo.upload_date)} | Size: ${formatFileSize(datasetInfo.file_size)}`;

    grid.innerHTML = '';

    // Common actions (View/Edit)
    if (datasetInfo.is_owner || datasetInfo.access_level === 'edit') {
        grid.appendChild(createActionCard('📝', 'Edit Dataset', 'Modify dataset content and save versions', () => {
            window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
        }));
    } else {
        grid.appendChild(createActionCard('👁️', 'View Content', 'View dataset content in read-only mode', () => {
            window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
        }));
    }

    // Provenance (Timeline) - Available to all with access
    grid.appendChild(createActionCard('📜', 'Provenance', 'View full version history and changes', () => {
        window.location.href = `/timeline.html?dataset=${currentDatasetId}`;
    }));

    // Trust Score - Available to all with access
    grid.appendChild(createActionCard('📊', 'Trust Score', 'Analyze data reliability and integrity', () => {
        window.location.href = `/trust-score.html?dataset=${currentDatasetId}`;
    }));

    // Report - Available to all with access
    grid.appendChild(createActionCard('📋', 'View Report', 'Generate comprehensive data report', () => {
        window.location.href = `/report.html?dataset=${currentDatasetId}`;
    }));

    // Owner only actions
    if (datasetInfo.is_owner) {
        grid.appendChild(createActionCard('🛡️', 'Verify Integrity', 'Check for unauthorized tampering', () => {
            window.location.href = `/verify-dataset.html?dataset=${currentDatasetId}`;
        }, 'owner-only'));

        grid.appendChild(createActionCard('👥', 'Manage Access', 'Share with others and manage permissions', () => {
            window.location.href = `/share.html?dataset=${currentDatasetId}`;
        }, 'owner-only'));

        grid.appendChild(createActionCard('🗑️', 'Delete Dataset', 'Permanently remove this dataset', async () => {
            if (confirm('Are you sure you want to delete this dataset? This action cannot be undone.')) {
                await deleteDataset();
            }
        }, 'owner-only', true));
    }
}

function createActionCard(icon, title, desc, onClick, extraClass = '', isDanger = false) {
    const card = document.createElement('div');
    card.className = `action-card ${extraClass}`;
    if (isDanger) card.style.borderColor = '#ffcdd2';
    
    card.innerHTML = `
        <span class="action-icon">${icon}</span>
        <span class="action-title">${title}</span>
        <span class="action-desc">${desc}</span>
    `;
    
    card.onclick = onClick;
    return card;
}

async function deleteDataset() {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/datasets/${currentDatasetId}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) throw new Error('Delete failed');
        alert('Dataset deleted successfully');
        window.location.href = '/dashboard.html';
    } catch (error) {
        alert(error.message);
    }
}

function setupEventListeners() {
    document.getElementById('dashboardBtn').onclick = () => window.location.href = '/dashboard.html';
    document.getElementById('logoutBtn').onclick = () => {
        localStorage.removeItem('token');
        window.location.href = '/index.html';
    };
}

