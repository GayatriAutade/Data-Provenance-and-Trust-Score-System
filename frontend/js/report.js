let currentDatasetId = null;
let globalData = {
    dataset: null,
    versions: [],
    verifyData: null
};

document.addEventListener('DOMContentLoaded', () => {
    loadReportData();
    setupEventListeners();
});

async function loadReportData() {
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

        globalData.dataset = await datasetResponse.json();
        globalData.versions = versionsResponse.ok ? await versionsResponse.json() : [];
        globalData.trustData = await trustResponse.json();
        globalData.verifyData = await verifyResponse.json();

        renderReport();

        if (params.get('download') === 'true') {
            document.getElementById('downloadBtn').click();
        }

    } catch (error) {
        console.error('Error loading report:', error);
    }
}

function renderReport() {
    const { dataset, versions, trustData, verifyData } = globalData;
    populateDatasetInput(dataset);
    populateLoggedActions(dataset, versions, verifyData);
    populateTimeline(dataset, versions, verifyData);
    updateTrustScore(trustData);
    updateIntegrityValidation(verifyData);
}

function populateDatasetInput(dataset) {
    const idDisplay = document.getElementById('datasetIdDisplay');
    if (idDisplay) idDisplay.value = dataset.original_filename || currentDatasetId;
    
    const typeDisplay = document.getElementById('displayType');
    if (typeDisplay && dataset.filename) {
        const ext = dataset.filename.split('.').pop().toUpperCase();
        typeDisplay.textContent = ext;
    }

    const sourceDisplay = document.getElementById('displaySource');
    if (sourceDisplay) sourceDisplay.textContent = 'Authenticated System User';

    const sensitivityDisplay = document.getElementById('displaySensitivity');
    if (sensitivityDisplay) {
        sensitivityDisplay.textContent = dataset.file_size > 500000 ? 'Confidential (High)' : 'Restricted (Internal)';
    }
}

function populateLoggedActions(dataset, versions, verifyData) {
    const tbody = document.getElementById('actionsTableBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    // Add Ingested action
    const ingestRow = document.createElement('tr');
    ingestRow.innerHTML = `
        <td>${formatTime(dataset.upload_date)}</td>
        <td><i class="fas fa-database"></i> <strong>Ingested</strong></td>
        <td>System</td>
        <td>Valid</td>
        <td><span class="status-badge valid">Valid</span></td>
    `;
    tbody.appendChild(ingestRow);
    
    // Add versions as Transformed Data (sorted chronologically for the table)
    const sortedVersions = [...versions].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    
    sortedVersions.forEach(v => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${formatTime(v.created_at)}</td>
            <td><i class="fas fa-sync"></i> <strong>${v.change_description.includes('Rollback') ? 'Rollback' : 'Transformed'}</strong></td>
            <td>${v.created_by_email || 'User'}</td>
            <td>Valid</td>
            <td><span class="status-badge valid">Valid</span></td>
        `;
        tbody.appendChild(row);
    });
    
    // If tampered, add a Tampering Detected row with the last modifier info
    if (!verifyData.is_authentic && sortedVersions.length > 0) {
        const lastVersion = sortedVersions[sortedVersions.length - 1];
        const tamperedRow = document.createElement('tr');
        tamperedRow.innerHTML = `
            <td>${formatTime(new Date())}</td>
            <td><i class="fas fa-exclamation-triangle"></i> <strong>Tampering Detected</strong></td>
            <td>${lastVersion.created_by_email || 'Unknown'}</td>
            <td class="tampering-text">Hash Mismatch</td>
            <td><i class="fas fa-exclamation-triangle" style="color: #d9534f;"></i></td>
        `;
        tbody.appendChild(tamperedRow);
    }
}

function populateTimeline(dataset, versions, verifyData) {
    const timeline = document.getElementById('reportTimeline');
    if (!timeline) return;
    
    timeline.innerHTML = '';
    
    // Ingested
    const ingestItem = document.createElement('div');
    ingestItem.className = 'timeline-item';
    ingestItem.innerHTML = `
        <span class="time">${formatTime(dataset.upload_date)}</span>
        <div class="dot"></div>
        <div class="content">
            <i class="fas fa-database"></i> INGESTED BY SYSTEM
        </div>
    `;
    timeline.appendChild(ingestItem);
    
    // Versions (sorted chronologically)
    const sortedVersions = [...versions].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    
    sortedVersions.forEach(v => {
        const item = document.createElement('div');
        item.className = 'timeline-item';
        const isRollback = v.change_description.includes('Rollback');
        item.innerHTML = `
            <span class="time">${formatTime(v.created_at)}</span>
            <div class="dot"></div>
            <div class="content">
                <i class="fas ${isRollback ? 'fa-history' : 'fa-hand-paper'}"></i> ${v.change_description} <span class="actor">${v.created_by_email || 'User'}</span>
            </div>
        `;
        timeline.appendChild(item);
    });
    
    // Tampering alert with actual user if exists
    if (!verifyData.is_authentic) {
        const lastVersion = sortedVersions.length > 0 ? sortedVersions[sortedVersions.length - 1] : null;
        const alertItem = document.createElement('div');
        alertItem.className = 'timeline-item alert';
        const userDisplay = lastVersion ? lastVersion.created_by_email : 'UNKNOWN USER';
        alertItem.innerHTML = `
            <span class="time">${formatTime(new Date())}</span>
            <div class="dot alert"></div>
            <div class="content">
                <i class="fas fa-exclamation-triangle"></i> Hash Mismatch Detected by <span class="actor alert">${userDisplay}</span>
            </div>
        `;
        timeline.appendChild(alertItem);
    }
}

function updateTrustScore(trustData) {
    const score = trustData.score;
    const status = trustData.level;
    
    const scoreValue = document.querySelector('.score-value');
    const scoreStatus = document.querySelector('.score-status');
    const gaugePath = document.getElementById('gaugePath');
    
    if (scoreValue) scoreValue.textContent = score;
    
    let color = '#f44336';
    if (status === 'HIGH') {
        color = '#4caf50';
    } else if (status === 'MODERATE') {
        color = '#ffeb3b';
    } else if (status === 'LOW') {
        color = '#ff9800';
    }
    
    if (scoreStatus) {
        scoreStatus.textContent = status;
        scoreValue.style.color = color;
    }
    
    if (gaugePath) {
        const circumference = 251.2;
        const offset = circumference - (score / 100) * circumference;
        gaugePath.style.strokeDasharray = `${circumference} ${circumference}`;
        gaugePath.style.strokeDashoffset = offset;
    }
}

function updateIntegrityValidation(verifyData) {
    const statusCard = document.querySelector('.validation-status');
    const hashValue = document.querySelector('.hash-value');
    const warningBox = document.querySelector('.warning-box');
    
    if (verifyData.is_authentic) {
        if (statusCard) {
            statusCard.className = 'validation-status valid';
            statusCard.innerHTML = `
                <i class="fas fa-check-circle" style="color: #4caf50;"></i>
                <div class="status-text">
                    <h3 style="color: #4caf50;">Integrity Verified</h3>
                    <p>No tampering detected. Dataset is authentic.</p>
                </div>
            `;
            statusCard.style.backgroundColor = '#f1f8e9';
            statusCard.style.borderColor = '#c5e1a5';
        }
        if (warningBox) warningBox.style.display = 'none';
        
        if (hashValue) {
            hashValue.textContent = (verifyData.original_hash || 'unknown').substring(0, 8) + '...' + (verifyData.original_hash || '').substring(56);
        }
    } else {
        if (statusCard) {
            statusCard.className = 'validation-status alert';
            // Keep default red alert style from CSS
        }
        if (warningBox) warningBox.style.display = 'flex';
        
        if (hashValue) {
            hashValue.textContent = (verifyData.current_hash || 'unknown').substring(0, 8) + '...' + (verifyData.current_hash || '').substring(56);
        }
    }
}

function setupEventListeners() {
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.history.back();
        });
    }

    const downloadBtn = document.getElementById('downloadBtn');
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            const { dataset, versions, verifyData } = globalData;
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();
            const pageWidth = doc.internal.pageSize.getWidth();
            let yPos = 20;

            // Header
            doc.setFillColor(36, 59, 122); // #243b7a
            doc.rect(0, 0, pageWidth, 40, 'F');
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.text('DATA PROVENANCE & TRUST SYSTEM', pageWidth / 2, 20, { align: 'center' });
            doc.setFontSize(14);
            doc.text('Compliance & Integrity Report', pageWidth / 2, 32, { align: 'center' });

            yPos = 55;
            doc.setTextColor(0, 0, 0);

            // Report Info
            doc.setFontSize(10);
            doc.text(`Generated on: ${new Date().toLocaleString()}`, pageWidth - 20, yPos, { align: 'right' });
            yPos += 15;

            // Dataset Information Section
            doc.setFontSize(16);
            doc.setTextColor(36, 59, 122);
            doc.text('DATASET INFORMATION', 20, yPos);
            doc.setDrawColor(200, 200, 200);
            doc.line(20, yPos + 2, pageWidth - 20, yPos + 2);
            yPos += 12;

            doc.setFontSize(11);
            doc.setTextColor(50, 50, 50);
            const datasetInfo = [
                ['Dataset ID:', dataset.filename || currentDatasetId],
                ['Original Filename:', dataset.original_filename || 'N/A'],
                ['File Type:', dataset.filename ? dataset.filename.split('.').pop().toUpperCase() : 'N/A'],
                ['File Size:', formatFileSize(dataset.file_size)],
                ['Upload Date:', formatDate(dataset.upload_date)],
                ['Last Modified:', dataset.last_modified ? formatDate(dataset.last_modified) : 'Never']
            ];

            datasetInfo.forEach(info => {
                if (yPos > 280) { doc.addPage(); yPos = 20; }
                doc.setFont('helvetica', 'bold');
                doc.text(info[0], 25, yPos);
                doc.setFont('helvetica', 'normal');
                
                // Wrap text if too long
                const textValue = String(info[1]);
                const wrappedText = doc.splitTextToSize(textValue, pageWidth - 80);
                doc.text(wrappedText, 70, yPos);
                yPos += (wrappedText.length * 7);
            });

            yPos += 10;

            // Integrity Status Section
            doc.setFontSize(16);
            doc.setTextColor(36, 59, 122);
            doc.text('INTEGRITY & TRUST ANALYSIS', 20, yPos);
            doc.line(20, yPos + 2, pageWidth - 20, yPos + 2);
            yPos += 12;

            const isAuthentic = verifyData.is_authentic;
            const trustScore = parseInt(document.querySelector('.score-value').textContent) || 0;
            
            // Draw Trust Gauge in PDF
            const gaugeX = pageWidth / 2;
            const gaugeY = yPos + 45;
            const radius = 35;
            const thickness = 10;

            // Background Arc (Grey)
            doc.setDrawColor(230, 230, 230);
            doc.setLineWidth(thickness);
            // jsPDF doesn't have a simple "arc" for stroke, we'll draw many small segments for the gauge
            function drawArcSegment(x, y, r, startAngle, endAngle, color) {
                doc.setDrawColor(color[0], color[1], color[2]);
                const segments = 60;
                const step = (endAngle - startAngle) / segments;
                for (let i = 0; i < segments; i++) {
                    const a1 = startAngle + i * step;
                    const a2 = a1 + step;
                    const x1 = x + r * Math.cos(a1);
                    const y1 = y + r * Math.sin(a1);
                    const x2 = x + r * Math.cos(a2);
                    const y2 = y + r * Math.sin(a2);
                    doc.line(x1, y1, x2, y2);
                }
            }

            // Background (Full 180 degree grey arc)
            drawArcSegment(gaugeX, gaugeY, radius, Math.PI, 2 * Math.PI, [240, 240, 240]);

            // Colored Gradient Arc
            const scoreAngle = Math.PI + (trustScore / 100) * Math.PI;
            const segments = trustScore; // 1 segment per score point
            for (let i = 0; i < segments; i++) {
                const perc = i / 100;
                let r, g, b;
                if (perc < 0.5) {
                    // Red to Yellow
                    r = 217 + (255 - 217) * (perc * 2);
                    g = 83 + (193 - 83) * (perc * 2);
                    b = 79 + (7 - 79) * (perc * 2);
                } else {
                    // Yellow to Green
                    r = 255 + (76 - 255) * ((perc - 0.5) * 2);
                    g = 193 + (175 - 193) * ((perc - 0.5) * 2);
                    b = 7 + (80 - 7) * ((perc - 0.5) * 2);
                }
                
                const a1 = Math.PI + (i / 100) * Math.PI;
                const a2 = a1 + (Math.PI / 100);
                const x1 = gaugeX + radius * Math.cos(a1);
                const y1 = gaugeY + radius * Math.sin(a1);
                const x2 = gaugeX + radius * Math.cos(a2);
                const y2 = gaugeY + radius * Math.sin(a2);
                doc.setDrawColor(r, g, b);
                doc.line(x1, y1, x2, y2);
            }

            // Score Text in Center of Gauge
            doc.setFontSize(28);
            doc.setTextColor(50, 50, 50);
            doc.setFont('helvetica', 'bold');
            doc.text(String(trustScore), gaugeX, gaugeY - 10, { align: 'center' });
            
            doc.setFontSize(12);
            let statusText = 'HIGH';
            let statusColor = [76, 175, 80];
            if (trustScore < 25) { statusText = 'CRITICAL'; statusColor = [217, 83, 79]; }
            else if (trustScore < 50) { statusText = 'LOW'; statusColor = [255, 152, 0]; }
            else if (trustScore < 75) { statusText = 'MODERATE'; statusColor = [255, 193, 7]; }
            
            doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
            doc.text(statusText, gaugeX, gaugeY + 2, { align: 'center' });

            yPos += 70; // Move yPos down after the gauge
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.text('Verification Status:', 25, yPos);
            
            if (isAuthentic) {
                doc.setTextColor(76, 175, 80); // Success Green
                doc.text('AUTHENTIC / VERIFIED', 70, yPos);
            } else {
                doc.setTextColor(217, 83, 79); // Alert Red
                doc.text('TAMPERING DETECTED!', 70, yPos);
            }
            
            yPos += 10;
            doc.setTextColor(50, 50, 50);
            doc.setFont('helvetica', 'bold');
            doc.text('Trust Score:', 25, yPos);
            doc.setFont('helvetica', 'normal');
            doc.text(`${trustScore}/100`, 70, yPos);
            
            yPos += 10;
            doc.setFont('helvetica', 'bold');
            doc.text('Integrity Hash:', 25, yPos);
            doc.setFontSize(9);
            doc.setFont('courier', 'normal');
            const hashText = verifyData.current_hash || 'N/A';
            const wrappedHash = doc.splitTextToSize(hashText, pageWidth - 80);
            doc.text(wrappedHash, 70, yPos);
            yPos += (wrappedHash.length * 6) + 10;
            
            // Reset line width and color before new section
            doc.setLineWidth(0.1);
            doc.setDrawColor(200, 200, 200);

            // Check if we need a new page for Provenance Log
            if (yPos > 240) { doc.addPage(); yPos = 20; }
            else { yPos += 10; }

            // Provenance Log Section
            doc.setFontSize(16);
            doc.setTextColor(36, 59, 122);
            doc.setFont('helvetica', 'bold');
            doc.text('PROVENANCE LOG', 20, yPos);
            doc.line(20, yPos + 2, pageWidth - 20, yPos + 2);
            yPos += 12;

            // Define column positions and widths for better layout
            const leftMargin = 15;
            const colTimestamp = leftMargin;
            const colTimestampWidth = 32;
            const colAction = colTimestamp + colTimestampWidth;
            const colActionWidth = 60;
            const colActor = colAction + colActionWidth;
            const colActorWidth = 50;
            const colStatus = colActor + colActorWidth;
            const rightMargin = pageWidth - 15;

            // Table Header
            doc.setFillColor(36, 59, 122);
            doc.rect(leftMargin, yPos - 6, rightMargin - leftMargin, 10, 'F');
            doc.setFontSize(9);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(255, 255, 255);
            doc.text('Timestamp', colTimestamp + 2, yPos);
            doc.text('Action', colAction + 2, yPos);
            doc.text('Actor', colActor + 2, yPos);
            doc.text('Status', colStatus + 2, yPos);
            yPos += 12;

            doc.setTextColor(50, 50, 50);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);

            function drawTableRow(timestamp, action, actor, status, statusColor = [76, 175, 80]) {
                if (yPos > 270) { doc.addPage(); yPos = 20; }
                
                const currentY = yPos;
                
                // Truncate long text instead of wrapping to keep single line
                const truncateText = (text, maxLength) => {
                    if (text.length > maxLength) {
                        return text.substring(0, maxLength - 3) + '...';
                    }
                    return text;
                };
                
                const truncatedAction = truncateText(action, 45);
                const truncatedActor = truncateText(actor, 35);
                const rowHeight = 8;

                // Draw cell backgrounds
                doc.setFillColor(249, 249, 249);
                doc.rect(leftMargin, currentY - 4, rightMargin - leftMargin, rowHeight, 'F');
                
                // Draw cell borders
                doc.setDrawColor(220, 220, 220);
                doc.setLineWidth(0.3);
                doc.line(leftMargin, currentY + rowHeight - 4, rightMargin, currentY + rowHeight - 4);
                
                // Draw column separators
                doc.line(colAction - 2, currentY - 4, colAction - 2, currentY + rowHeight - 4);
                doc.line(colActor - 2, currentY - 4, colActor - 2, currentY + rowHeight - 4);
                doc.line(colStatus - 2, currentY - 4, colStatus - 2, currentY + rowHeight - 4);

                // Render timestamp
                doc.setTextColor(50, 50, 50);
                doc.setFont('helvetica', 'normal');
                doc.text(timestamp, colTimestamp + 2, currentY);
                
                // Render action column
                doc.text(truncatedAction, colAction + 2, currentY);
                
                // Render actor column
                doc.text(truncatedActor, colActor + 2, currentY);
                
                // Render status
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(statusColor[0], statusColor[1], statusColor[2]);
                doc.text(status, colStatus + 2, currentY);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(50, 50, 50);
                
                yPos += rowHeight + 2;
            }

            // 1. Ingested
            drawTableRow(
                formatDate(dataset.upload_date),
                'Ingested (Original Upload)',
                'System',
                'Valid'
            );

            // 2. Versions (sorted chronologically)
            const sortedVersions = [...versions].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            
            sortedVersions.forEach((v) => {
                let actionDesc = 'Data Modified';
                if (v.change_description) {
                    if (v.change_description.includes('Rollback')) {
                        actionDesc = 'Rollback';
                    } else if (v.change_description.includes('Lines')) {
                        const match = v.change_description.match(/(\d+)/);
                        if (match) {
                            actionDesc = `${match[1]} lines changed`;
                        }
                    } else {
                        actionDesc = v.change_description.substring(0, 30);
                    }
                }
                
                drawTableRow(
                    formatDate(v.created_at),
                    actionDesc,
                    v.created_by_email || 'User',
                    'Valid'
                );
            });

            // 3. Tamper Alert
            if (!isAuthentic) {
                const lastModifier = sortedVersions.length > 0 ? (sortedVersions[sortedVersions.length - 1].created_by_email || 'Unknown') : 'Unknown';
                drawTableRow(
                    formatDate(new Date()),
                    'Hash Mismatch Detected',
                    lastModifier,
                    'TAMPERED',
                    [217, 83, 79]
                );
            }

            // Footer (on every page if needed, but here just at the end)
            if (yPos > 270) { doc.addPage(); yPos = 20; }
            yPos = 285;
            doc.setFontSize(9);
            doc.setTextColor(150, 150, 150);
            doc.setFont('helvetica', 'italic');
            doc.text('This report is generated automatically by the Data Provenance & Trust System.', pageWidth / 2, yPos, { align: 'center' });
            doc.text('The integrity of this document is linked to the blockchain/immutable log records.', pageWidth / 2, yPos + 5, { align: 'center' });

            doc.save(`Provenance_Report_${dataset.original_filename || 'dataset'}.pdf`);
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('token');
            window.location.href = 'index.html';
        });
    }
}

