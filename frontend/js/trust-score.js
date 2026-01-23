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
        const [datasetResponse, versionsResponse, verifyResponse] = await Promise.all([
            fetch(`/datasets/${currentDatasetId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch(`/datasets/${currentDatasetId}/versions`, {
                headers: { 'Authorization': `Bearer ${token}` }
            }),
            fetch(`/datasets/${currentDatasetId}/verify`, {
                headers: { 'Authorization': `Bearer ${token}` }
            })
        ]);

        if (!datasetResponse.ok || !verifyResponse.ok) {
            throw new Error('Failed to load dataset data');
        }

        const dataset = await datasetResponse.json();
        const versions = versionsResponse.ok ? await versionsResponse.json() : [];
        const verifyData = await verifyResponse.json();

        // Calculate trust score
        const trustScore = calculateTrustScore(dataset, versions, verifyData);

        // Display results
        displayTrustScore(dataset, trustScore, versions, verifyData);
        displayDatasetInfo(dataset, versions);

    } catch (error) {
        alert('Error loading trust score: ' + error.message);
        window.location.href = 'dashboard.html';
    } finally {
        hideLodingSpinner();
    }
}

function calculateTrustScore(dataset, versions, verifyData) {
    let score = 0;
    const factors = {};

    // Factor 1: Authenticity (0-25 points)
    // If data is not tampered, get full 25 points, otherwise 0
    factors.authenticity = verifyData.is_authentic ? 25 : 0;
    score += factors.authenticity;

    // Factor 2: Version History Stability (0-25 points)
    // Fewer versions = more stable = higher score
    // More than 10 versions reduces trust
    const versionCount = versions.length || 1;
    if (versionCount <= 2) {
        factors.version = 25; // Original + 1 version = stable
    } else if (versionCount <= 5) {
        factors.version = 20; // Few modifications
    } else if (versionCount <= 10) {
        factors.version = 15; // Moderate modifications
    } else {
        factors.version = Math.max(5, 25 - (versionCount - 10) * 2); // Many modifications
    }
    score += factors.version;

    // Factor 3: Data Age/Recency (0-25 points)
    // Recent uploads are fresher, but too recent might be concerning
    // Optimal: uploaded within last 30 days
    const uploadDate = new Date(dataset.upload_date);
    const daysSinceUpload = (new Date() - uploadDate) / (1000 * 60 * 60 * 24);
    
    if (daysSinceUpload <= 7) {
        factors.age = 25; // Very recent
    } else if (daysSinceUpload <= 30) {
        factors.age = 23; // Recent
    } else if (daysSinceUpload <= 90) {
        factors.age = 20; // Moderately recent
    } else if (daysSinceUpload <= 365) {
        factors.age = 15; // Older
    } else {
        factors.age = 10; // Very old
    }
    score += factors.age;

    // Factor 4: File Size Consistency (0-25 points)
    // Large files that haven't been modified much are more trustworthy
    // But extremely large files might be concerning
    const fileSizeMB = dataset.file_size / (1024 * 1024);
    if (fileSizeMB > 100) {
        factors.size = 10; // Large file = potential concern
    } else if (fileSizeMB > 50) {
        factors.size = 15;
    } else if (fileSizeMB > 10) {
        factors.size = 20;
    } else {
        factors.size = 25; // Reasonable file size
    }
    score += factors.size;

    // Bonus: If data has been stable (no recent changes)
    if (versions.length > 1) {
        const lastVersion = versions[versions.length - 1];
        const lastModDate = new Date(lastVersion.created_at);
        const daysSinceModified = (new Date() - lastModDate) / (1000 * 60 * 60 * 24);
        
        if (daysSinceModified > 30) {
            score = Math.min(100, score + 5); // +5 bonus if not modified in 30 days
        }
    }

    return {
        overall: Math.min(100, Math.round(score)),
        authenticity: factors.authenticity,
        version: factors.version,
        age: factors.age,
        size: factors.size
    };
}

function getTrustLevel(score) {
    if (score >= 75) return 'HIGH';
    if (score >= 50) return 'MODERATE';
    if (score >= 25) return 'LOW';
    return 'CRITICAL';
}

function getTrustLevelClass(score) {
    if (score >= 75) return 'trust-high';
    if (score >= 50) return 'trust-moderate';
    if (score >= 25) return 'trust-low';
    return 'trust-critical';
}

function displayTrustScore(dataset, trustScore, versions, verifyData) {
    const scoreNumberEl = document.getElementById('scoreNumber');
    const scoreLabelEl = document.getElementById('scoreLabel');
    
    if (scoreNumberEl) scoreNumberEl.textContent = trustScore.overall;
    if (scoreLabelEl) {
        const level = getTrustLevel(trustScore.overall);
        scoreLabelEl.textContent = level;
    }
    
    // Update gauge needle rotation (-90 to +90 degrees for semicircle)
    const angle = (trustScore.overall / 100) * 180 - 90;
    const needle = document.getElementById('needle');
    if (needle) {
        needle.setAttribute('style', `transform: rotate(${angle}deg); transform-origin: 100px 120px;`);
    }

    // Update factor bars
    updateFactorBar('authenticity', trustScore.authenticity, 25);
    updateFactorBar('version', trustScore.version, 25);
    updateFactorBar('age', trustScore.age, 25);
    updateFactorBar('size', trustScore.size, 25);

    // Update assessment text
    const assessmentText = getAssessmentText(trustScore, verifyData);
    const assessmentEl = document.getElementById('assessmentText');
    if (assessmentEl) assessmentEl.textContent = assessmentText;

    // Add class to gauge container for color coding
    const container = document.querySelector('.gauge-container');
    if (container) {
        container.className = `gauge-container ${getTrustLevelClass(trustScore.overall)}`;
    }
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

function getAssessmentText(trustScore, verifyData) {
    const level = getTrustLevel(trustScore.overall);
    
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
    if (elements.uploadDate) elements.uploadDate.textContent = formatDate(dataset.upload_date);
    if (elements.versionCount) elements.versionCount.textContent = versions.length || 1;
    
    if (elements.lastModified) {
        if (versions.length > 0) {
            const lastVersion = versions[versions.length - 1];
            elements.lastModified.textContent = formatDate(lastVersion.created_at);
        } else {
            elements.lastModified.textContent = 'Never modified';
        }
    }
}

function setupEventListeners() {
    document.getElementById('backBtn').addEventListener('click', () => {
        window.location.href = 'dashboard.html';
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        localStorage.removeItem('token');
        window.location.href = 'index.html';
    });

    document.getElementById('verifyBtn').addEventListener('click', () => {
        window.location.href = `/verify-dataset.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('timelineBtn').addEventListener('click', () => {
        window.location.href = `/timeline.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('reportBtn').addEventListener('click', () => {
        window.location.href = `/report.html?dataset=${currentDatasetId}`;
    });

    document.getElementById('editBtn').addEventListener('click', () => {
        window.location.href = `/edit-dataset.html?dataset=${currentDatasetId}`;
    });
}

function hideLodingSpinner() {
    document.getElementById('loadingSpinner').style.display = 'none';
    document.getElementById('trustScoreContainer').style.display = 'block';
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
