let currentDatasetId = null;

document.addEventListener('DOMContentLoaded', () => {
    loadTrustScore();
    setupEventListeners();
});

async function loadTrustScore() {
    try {
        const params = new URLSearchParams(window.location.search);
        currentDatasetId = params.get('dataset');
        
        if (!currentDatasetId) {
            alert('No dataset selected');
            window.location.href = 'dashboard.html';
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = 'index.html';
            return;
        }

        // Fetch dataset info, versions, and verification status
        const [datasetResponse, versionsResponse, trustResponse, verifyResponse] = await Promise.all([
            fetch(`/datasets/${currentDatasetId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch(`/datasets/${currentDatasetId}/versions`, {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch(`/datasets/${currentDatasetId}/trust-score`, {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch(`/datasets/${currentDatasetId}/verify`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
        ]);

        if (!datasetResponse.ok || !trustResponse.ok || !verifyResponse.ok) {
            throw new Error('Failed to load dataset data');
        }

        const dataset = await datasetResponse.json();
        const versions = versionsResponse.ok ? await versionsResponse.json() : [];
        const trustData = await trustResponse.json();
        const verifyData = await verifyResponse.json();

        // Display results
        displayTrustScore(dataset, trustData, versions, verifyData);
        displayDatasetInfo(dataset, versions);
        setupAccessControls(dataset);

    } catch (error) {
        alert('Error loading trust score: ' + error.message);
        window.location.href = 'dashboard.html';
    } finally {
        hideLodingSpinner();
    }
}

function getTrustLevelClass(score) {
    if (score >= 75) return 'trust-high';
    if (score >= 50) return 'trust-moderate';
    if (score >= 25) return 'trust-low';
    return 'trust-critical';
}

function displayTrustScore(dataset, trustData, versions, verifyData) {
    const scoreNumberEl = document.getElementById('scoreNumber');
    const scoreLabelEl = document.getElementById('scoreLabel');
    
    if (scoreNumberEl) scoreNumberEl.textContent = trustData.score;
    if (scoreLabelEl) {
        scoreLabelEl.textContent = trustData.level;
    }
    
    // Update gauge progress arc using stroke-dasharray
    // Circumference of the arc: ~251.2 pixels for the arc path
    const circumference = 251.2;
    const offset = circumference - (trustData.score / 100) * circumference;
    const gaugePath = document.getElementById('gaugePath');
    if (gaugePath) {
        gaugePath.style.strokeDasharray = `${circumference - offset} ${circumference}`;
    }

    // Update factor bars
    updateFactorBar('authenticity', trustData.factors.authenticity, 25);
    updateFactorBar('version', trustData.factors.version, 25);
    updateFactorBar('age', trustData.factors.age, 25);
    updateFactorBar('size', trustData.factors.size, 25);

    // Update assessment text
    const assessmentText = getAssessmentText(trustData, verifyData);
    const assessmentEl = document.getElementById('assessmentText');
    if (assessmentEl) assessmentEl.textContent = assessmentText;
}

function updateFactorBar(factor, score, maxScore) {
    const percentage = (score / maxScore) * 100;
    const fillElement = document.getElementById(`${factor}Fill`);
    const valueElement = document.getElementById(`${factor}Value`);
    
    if (!fillElement || !valueElement) {
        console.warn(`Missing elements for factor: ${factor}`);
        return;
    }
    
    fillElement.style.width = percentage + '%';
    valueElement.textContent = `${score}/${maxScore}`;
    
    // Color code the bar
    if (percentage >= 80) {
        fillElement.style.backgroundColor = '#4CAF50'; // Green
    } else if (percentage >= 60) {
        fillElement.style.backgroundColor = '#8BC34A'; // Light green
    } else if (percentage >= 40) {
        fillElement.style.backgroundColor = '#FFC107'; // Yellow
    } else if (percentage >= 20) {
        fillElement.style.backgroundColor = '#FF9800'; // Orange
    } else {
        fillElement.style.backgroundColor = '#F44336'; // Red
    }
}

function getAssessmentText(trustData, verifyData) {
    const level = trustData.level;
    
    let assessment = '';
    
    if (level === 'HIGH') {
        assessment = '✓ This dataset has a HIGH trust score. It appears to be authentic and stable.';
    } else if (level === 'MODERATE') {
        assessment = '⚠ This dataset has a MODERATE trust score. It may have undergone some modifications.';
    } else if (level === 'LOW') {
        assessment = '⚠ This dataset has a LOW trust score. It may have significant modifications or issues.';
    } else {
        assessment = '✗ This dataset has a CRITICAL trust score. Use with caution.';
    }

    if (!verifyData.is_authentic) {
        assessment += ' The data appears to have been tampered with.';
    }

    return assessment;
}

function displayDatasetInfo(dataset, versions) {
    const elements = {
        datasetName: document.getElementById('datasetName'),
        fileName: document.getElementById('fileName'),
        fileSize: document.getElementById('fileSize'),
        uploadDate: document.getElementById('uploadDate'),
        versionCount: document.getElementById('versionCount'),
        lastModified: document.getElementById('lastModified')
    };

    if (elements.datasetName) elements.datasetName.textContent = dataset.original_filename || dataset.filename;
    if (elements.fileName) elements.fileName.textContent = dataset.filename;
    if (elements.fileSize) elements.fileSize.textContent = formatFileSize(dataset.file_size);
    if (elements.uploadDate) elements.uploadDate.textContent = formatDateTime(dataset.upload_date);
    if (elements.versionCount) elements.versionCount.textContent = versions.length || 1;
    
    if (elements.lastModified) {
        if (versions.length > 0) {
            const lastVersion = versions[versions.length - 1];
            elements.lastModified.textContent = formatDateTime(lastVersion.created_at);
        } else {
            elements.lastModified.textContent = 'Never modified';
        }
    }
}

function setupAccessControls(dataset) {
    const editBtn = document.getElementById('editBtn');
    if (editBtn) {
        if (dataset.access_level === 'edit' || dataset.access_level === 'owner') {
            editBtn.style.display = 'block';
        } else {
            editBtn.style.display = 'none';
        }
    }
}

function setupEventListeners() {
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = 'dashboard.html';
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = 'index.html';
        });
    }

    const verifyBtn = document.getElementById('verifyBtn');
    if (verifyBtn) {
        verifyBtn.addEventListener('click', () => {
            window.location.href = `/verify-dataset.html?dataset=${currentDatasetId}`;
        });
    }

    const timelineBtn = document.getElementById('timelineBtn');
    if (timelineBtn) {
        timelineBtn.addEventListener('click', () => {
            window.location.href = `/timeline.html?dataset=${currentDatasetId}`;
        });
    }

    const reportBtn = document.getElementById('reportBtn');
    if (reportBtn) {
        reportBtn.addEventListener('click', () => {
            window.location.href = `/report.html?dataset=${currentDatasetId}`;
        });
    }

    const editBtn = document.getElementById('editBtn');
    if (editBtn) {
        editBtn.addEventListener('click', () => {
            window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
        });
    }
}

function hideLodingSpinner() {
    document.getElementById('loadingSpinner').style.display = 'none';
    document.getElementById('trustScoreContainer').style.display = 'block';
}

