document.addEventListener('DOMContentLoaded', () => {
    loadTimeline();
    setupEventListeners();
});

let currentDatasetId = null;
let canEdit = false;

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
        canEdit = dataset.access_level === 'owner' || dataset.access_level === 'edit';
        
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
        <div class="timeline-entry" id="entry-${version.version_number}">
            <div class="timeline-marker"></div>
            <div class="timeline-content collapsible" onclick="toggleDiff(${version.version_number})">
                <div class="version-header">
                    <h3>Version ${version.version_number}</h3>
                    <div class="header-right">
                        <span class="timestamp">${formatDateTime(version.created_at)}</span>
                        <span class="toggle-icon">▼</span>
                    </div>
                </div>
                <p class="change-description">${escapeHtml(version.change_description)}</p>
                <p class="meta">Modified by: ${escapeHtml(version.created_by_email || 'User ID: ' + version.created_by)}</p>
                
                <div class="diff-container" id="diff-${version.version_number}" style="display: none;" onclick="event.stopPropagation()">
                    <div class="diff-loading">Loading changes...</div>
                </div>
            </div>
        </div>
    `).join('');
}

async function toggleDiff(versionNumber) {
    const diffContainer = document.getElementById(`diff-${versionNumber}`);
    const entry = document.getElementById(`entry-${versionNumber}`);
    const toggleIcon = entry.querySelector('.toggle-icon');
    
    if (diffContainer.style.display === 'none') {
        // Show and load if not already loaded
        diffContainer.style.display = 'block';
        toggleIcon.textContent = '▲';
        entry.classList.add('active');
        
        if (diffContainer.querySelector('.diff-loading')) {
            await loadDiff(versionNumber, diffContainer);
        }
    } else {
        // Hide
        diffContainer.style.display = 'none';
        toggleIcon.textContent = '▼';
        entry.classList.remove('active');
    }
}

async function loadDiff(versionNumber, container) {
    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/datasets/${currentDatasetId}/versions/${versionNumber}/diff`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) throw new Error('Failed to load diff');

        const data = await response.json();
        renderDiff(data, container);
    } catch (error) {
        container.innerHTML = `<div class="diff-error">Error loading changes: ${error.message}</div>`;
    }
}

async function rollbackToVersion(versionNumber) {
    if (!confirm(`Are you sure you want to rollback to version ${versionNumber}? This will create a new version with that content.`)) {
        return;
    }

    try {
        const token = localStorage.getItem('token');
        const response = await fetch(`/datasets/${currentDatasetId}/versions/${versionNumber}/rollback`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Rollback failed');
        }

        const result = await response.json();
        alert(result.message);
        loadTimeline(); // Refresh timeline to show the new rollback version
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

function renderDiff(data, container) {
    const { diff, version_number, prev_content, current_content } = data;
    
    if (version_number === 1) {
        // Special display for Version 1 (Initial commit)
        const maxLines = 15;
        const lines = current_content.split('\n');
        let displayContent = lines.slice(0, maxLines).join('\n');
        
        if (lines.length > maxLines) {
            displayContent += `\n... (${lines.length - maxLines} more lines)`;
        }
        
        container.innerHTML = `
            <div class="version-content-block">
                <h4>Initial File Content (${lines.length} lines total)</h4>
                <div class="diff-code">
                    <pre><code>${escapeHtml(displayContent)}</code></pre>
                </div>
            </div>
        `;
        return;
    }

    if (!current_content && (!diff || diff.length === 0)) {
        container.innerHTML = '<div class="diff-no-changes">No content changes detected</div>';
        return;
    }

    // If we have diff data, display only changed lines
    if (diff && diff.length > 0) {
        // Filter only changed lines (added or removed)
        const changedLines = diff.filter(line => line.type !== 'unchanged');
        
        if (changedLines.length === 0) {
            container.innerHTML = '<div class="diff-no-changes">No content changes detected</div>';
            return;
        }
        
        // Process diff for Previous Version (Removed lines)
        const prevHtml = diff
            .filter(line => line.type === 'removed')
            .map(line => `<div class="line-removed-highlight">${escapeHtml(line.line)}</div>`)
            .join('');

        // Process diff for Current Version (Added lines)
        const currentHtml = diff
            .filter(line => line.type === 'added')
            .map(line => `<div class="line-added-highlight">${escapeHtml(line.line)}</div>`)
            .join('');

        // Display side-by-side comparison of only changed lines
        container.innerHTML = `
            <div class="version-diff-grid">
                <div class="version-content-block version-prev">
                    <h4>REMOVED LINES (${diff.filter(l => l.type === 'removed').length})</h4>
                    <div class="diff-code scrollable">
                        <div class="content-text">${prevHtml || '(No lines removed)'}</div>
                    </div>
                </div>
                <div class="version-content-block version-current">
                    <h4>ADDED LINES (${diff.filter(l => l.type === 'added').length})</h4>
                    <div class="diff-code scrollable">
                        <div class="content-text">${currentHtml || '(No lines added)'}</div>
                    </div>
                </div>
            </div>
        `;
    } else {
        // Fallback: display full current content
        const maxLines = 15;
        const lines = current_content.split('\n');
        let displayContent = lines.slice(0, maxLines).join('\n');
        
        if (lines.length > maxLines) {
            displayContent += `\n... (${lines.length - maxLines} more lines)`;
        }
        
        container.innerHTML = `
            <div class="version-content-block">
                <h4>Current Version (${lines.length} lines total)</h4>
                <div class="diff-code">
                    <pre><code>${escapeHtml(displayContent)}</code></pre>
                </div>
            </div>
        `;
    }
}

function setupEventListeners() {
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
        });
    }

    const dashboardBtn = document.getElementById('dashboardBtn');
    if (dashboardBtn) {
        dashboardBtn.addEventListener('click', () => {
            window.location.href = '/dashboard.html';
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = '/index.html';
        });
    }
}

function editDataset() {
    window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
