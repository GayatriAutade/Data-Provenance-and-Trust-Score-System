document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupFileUpload();
    setupEventListeners();
});

function setupFileUpload() {
    const uploadForm = document.getElementById('uploadForm');
    const fileInput = document.getElementById('fileInput');
    const fileLabel = document.querySelector('.file-label');
    
    // Update label when file is selected
    if (fileInput) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                const fileName = e.target.files[0].name;
                fileLabel.textContent = `Selected: ${fileName}`;
            }
        });
    }
    
    if (uploadForm) {
        uploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const fileInput = document.getElementById('fileInput');
            const file = fileInput.files[0];
            
            if (!file) {
                showStatus('Please select a file', 'error');
                return;
            }
            
            const token = localStorage.getItem('token');
            if (!token) {
                showStatus('Please login first', 'error');
                window.location.href = 'index.html';
                return;
            }
            
            const formData = new FormData();
            formData.append('file', file);
            
            try {
                const response = await fetch('/datasets/upload', {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    },
                    body: formData
                });
                
                if (!response.ok) {
                    const error = await response.json();
                    throw new Error(error.detail || 'Upload failed');
                }
                
                const result = await response.json();
                console.log('Upload successful:', result);
                showStatus('File uploaded successfully!', 'success');
                fileInput.value = '';
                fileLabel.textContent = 'Choose File (CSV, JSON, XLSX)';
                
                // Redirect to dashboard after 1 second
                setTimeout(() => {
                    console.log('Token before redirect:', localStorage.getItem('token'));
                    window.location.href = '/dashboard.html';
                }, 1000);
                
            } catch (error) {
                showStatus('Error uploading file: ' + error.message, 'error');
            }
        });
    }
}

function setupEventListeners() {
    const viewDatasetsBtn = document.getElementById('viewDatasetsBtn');
    if (viewDatasetsBtn) {
        viewDatasetsBtn.addEventListener('click', () => {
            window.location.href = 'dashboard.html';
        });
    }
    
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = 'upload.html';
        });
    }
}

function showStatus(message, type) {
    const statusDiv = document.getElementById('uploadStatus');
    if (statusDiv) {
        statusDiv.textContent = message;
        statusDiv.className = `status-message ${type}`;
    }
}

function logout() {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
}
