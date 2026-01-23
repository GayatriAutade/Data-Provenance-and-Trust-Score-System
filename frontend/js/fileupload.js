document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupFileUpload();
    setupEventListeners();
});

function setupFileUpload() {
    const uploadForm = document.getElementById('uploadForm');
    const fileInput = document.getElementById('fileInput');
    const dragDropArea = document.getElementById('dragDropArea');
    
    if (dragDropArea) {
        dragDropArea.addEventListener('click', () => {
            fileInput.click();
        });
        
        dragDropArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            dragDropArea.classList.add('dragover');
        });
        
        dragDropArea.addEventListener('dragleave', () => {
            dragDropArea.classList.remove('dragover');
        });
        
        dragDropArea.addEventListener('drop', (e) => {
            e.preventDefault();
            dragDropArea.classList.remove('dragover');
            
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                fileInput.files = files;
                uploadFile(files[0]);
            }
        });
    }
    
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            uploadFile(e.target.files[0]);
        }
    });
    
    if (uploadForm) {
        uploadForm.addEventListener('submit', (e) => {
            e.preventDefault();
        });
    }
}

async function uploadFile(file) {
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
        showStatus('Uploading...', 'success');
        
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
        
        const fileInput = document.getElementById('fileInput');
        fileInput.value = '';
        
        setTimeout(() => {
            window.location.href = '/dashboard.html';
        }, 1500);
        
    } catch (error) {
        showStatus('Error uploading file: ' + error.message, 'error');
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
