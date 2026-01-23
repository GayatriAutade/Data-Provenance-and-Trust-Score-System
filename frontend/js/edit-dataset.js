document.addEventListener('DOMContentLoaded', () => {
    loadDatasetContent();
    setupEventListeners();
});

let currentDatasetId = null;
let fileType = null;
let originalContent = '';
let tableEditor = null;

function getDatasetIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('dataset');
}

async function loadDatasetContent() {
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
        
        const response = await fetch(`/datasets/${currentDatasetId}/content`, {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Failed to load dataset');
        }

        const data = await response.json();
        originalContent = data.content;
        fileType = data.file_type;

        // Get dataset info to check access level
        const datasetResponse = await fetch(`/datasets/${currentDatasetId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const datasetInfo = await datasetResponse.json();
        const isReadOnly = datasetInfo.access_level === 'view';

        // Populate UI
        document.getElementById('datasetTitle').textContent = `Edit: ${data.filename}`;
        document.getElementById('fileName').textContent = data.filename;
        document.getElementById('fileType').textContent = data.file_type.toUpperCase();
        
        if (isReadOnly) {
            document.getElementById('saveBtn').style.display = 'none';
            document.getElementById('descriptionInput').style.display = 'none';
            document.getElementById('datasetTitle').textContent = `View: ${data.filename}`;
        }

        // Display as table for CSV, text for others
        if (data.file_type.toUpperCase() === 'CSV') {
            displayCSVAsTable(data.content, isReadOnly);
        } else {
            displayAsText(data.content, isReadOnly);
        }

    } catch (error) {
        alert('Error loading dataset: ' + error.message);
        window.location.href = '/dashboard.html';
    }
}

function displayCSVAsTable(content, readOnly = false) {
    const editor = document.getElementById('editor');
    const tableViewContainer = document.getElementById('tableViewContainer');
    
    // Hide text editor, show table
    editor.style.display = 'none';
    tableViewContainer.style.display = 'block';
    
    // Initialize table editor
    tableEditor = new TableEditor('csvTable');
    tableEditor.render(content, readOnly);
    
    // Track changes in table
    const table = tableViewContainer.querySelector('table');
    if (table && !readOnly) {
        table.addEventListener('input', () => {
            // Mark as modified when user edits
        });
    }
}

function displayAsText(content, readOnly = false) {
    const editor = document.getElementById('editor');
    const tableViewContainer = document.getElementById('tableViewContainer');
    
    // Show text editor, hide table
    editor.style.display = 'block';
    tableViewContainer.style.display = 'none';
    
    editor.value = content;
    if (readOnly) {
        editor.readOnly = true;
        editor.style.backgroundColor = '#f5f5f5';
    }
}

function setupEventListeners() {
    const saveBtn = document.getElementById('saveBtn');
    if (saveBtn) saveBtn.addEventListener('click', saveChanges);
    
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = '/dashboard.html';
        });
    }
    
    const timelineBtn = document.getElementById('timelineBtn');
    if (timelineBtn) {
        timelineBtn.addEventListener('click', () => {
            window.location.href = `/timeline.html?dataset=${currentDatasetId}`;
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

async function saveChanges() {
    try {
        const token = localStorage.getItem('token');
        
        // Get content from either table or text editor
        let content;
        if (fileType.toUpperCase() === 'CSV' && tableEditor) {
            content = tableEditor.getCSV();
        } else {
            content = document.getElementById('editor').value;
        }

        const customDescription = document.getElementById('descriptionInput').value.trim();

        if (!content) {
            showStatus('Content cannot be empty', 'error');
            return;
        }
        
        const response = await fetch(`/datasets/${currentDatasetId}/save-version`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                content: content,
                description: customDescription || "Manual edit"
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || 'Save failed');
        }

        const result = await response.json();
        
        // Show the actual change description instead of generic message
        const changeMsg = result.change_description || `Version ${result.version_number} created`;
        showStatus(`✓ Changes saved! ${changeMsg}`, 'success');
        document.getElementById('descriptionInput').value = '';
        
        // Update original content
        originalContent = content;

    } catch (error) {
        showStatus('Error: ' + error.message, 'error');
    }
}

function showStatus(message, type) {
    const statusDiv = document.getElementById('saveStatus');
    statusDiv.textContent = message;
    statusDiv.className = `status-message ${type}`;
    
    // Auto-hide success messages after 3 seconds
    if (type === 'success') {
        setTimeout(() => {
            statusDiv.textContent = '';
            statusDiv.className = 'status-message';
        }, 3000);
    }
}
