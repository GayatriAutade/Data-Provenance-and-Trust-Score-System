// CSV Parser and Table Generator
class CSVParser {
    // Parse CSV content into 2D array
    static parse(content) {
        const rows = [];
        let currentRow = [];
        let insideQuotes = false;
        let currentCell = '';

        for (let i = 0; i < content.length; i++) {
            const char = content[i];
            const nextChar = content[i + 1];

            if (char === '"') {
                if (insideQuotes && nextChar === '"') {
                    currentCell += '"';
                    i++;
                } else {
                    insideQuotes = !insideQuotes;
                }
            } else if (char === ',' && !insideQuotes) {
                currentRow.push(currentCell.trim());
                currentCell = '';
            } else if ((char === '\n' || char === '\r') && !insideQuotes) {
                if (currentCell || currentRow.length > 0) {
                    currentRow.push(currentCell.trim());
                    if (currentRow.some(cell => cell.length > 0)) {
                        rows.push(currentRow);
                    }
                    currentRow = [];
                    currentCell = '';
                }
                if (char === '\r' && nextChar === '\n') {
                    i++;
                }
            } else {
                currentCell += char;
            }
        }

        if (currentCell || currentRow.length > 0) {
            currentRow.push(currentCell.trim());
            if (currentRow.some(cell => cell.length > 0)) {
                rows.push(currentRow);
            }
        }

        return rows;
    }

    // Convert 2D array back to CSV
    static stringify(rows) {
        return rows.map(row => {
            return row.map(cell => {
                if (cell.includes(',') || cell.includes('"') || cell.includes('\n')) {
                    return '"' + cell.replace(/"/g, '""') + '"';
                }
                return cell;
            }).join(',');
        }).join('\n');
    }

    // Generate HTML table from parsed CSV
    static generateTable(rows, readOnly = false) {
        if (rows.length === 0) return '<p>No data</p>';

        let html = `<table class="data-table" ${readOnly ? '' : 'contenteditable="true"'}>`;
        
        // Detect if first row is header (often contains text-only)
        const isHeader = rows.length > 1 && this.isHeaderRow(rows[0]);

        rows.forEach((row, rowIndex) => {
            const rowClass = isHeader && rowIndex === 0 ? 'header-row' : '';
            html += `<tr class="${rowClass}">`;
            
            row.forEach((cell, colIndex) => {
                const cellTag = isHeader && rowIndex === 0 ? 'th' : 'td';
                const editableClass = readOnly ? '' : 'editable-cell';
                html += `<${cellTag} class="${editableClass}" data-row="${rowIndex}" data-col="${colIndex}">${this.escapeHtml(cell)}</${cellTag}>`;
            });
            
            html += '</tr>';
        });

        html += '</table>';
        return html;
    }

    // Simple heuristic to detect header row
    static isHeaderRow(row) {
        // If all cells contain no numbers or very few numbers, likely header
        const numericCount = row.filter(cell => !isNaN(cell) && cell.length > 0).length;
        return numericCount === 0 || numericCount < row.length * 0.3;
    }

    // Escape HTML special characters
    static escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Table Editor Manager
class TableEditor {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.data = [];
    }

    // Render table from CSV data
    render(csvContent, readOnly = false) {
        this.data = CSVParser.parse(csvContent);
        this.container.innerHTML = CSVParser.generateTable(this.data, readOnly);
        if (!readOnly) {
            this.attachEventListeners();
        }
    }

    // Get edited data as CSV
    getCSV() {
        // Extract data from table
        const table = this.container.querySelector('table');
        if (!table) return '';

        const rows = [];
        table.querySelectorAll('tr').forEach(tr => {
            const row = [];
            tr.querySelectorAll('td, th').forEach(cell => {
                row.push(cell.textContent.trim());
            });
            rows.push(row);
        });

        return CSVParser.stringify(rows);
    }

    // Attach event listeners for table editing
    attachEventListeners() {
        const cells = this.container.querySelectorAll('td, th');

        cells.forEach(cell => {
            // Prevent default contenteditable behavior for better control
            cell.addEventListener('keydown', (e) => {
                if (e.key === 'Tab') {
                    e.preventDefault();
                    this.moveFocus(e.shiftKey ? 'prev' : 'next');
                } else if (e.key === 'Enter' && e.ctrlKey) {
                    // Ctrl+Enter to move to next row
                    e.preventDefault();
                    this.moveToNextRow(cell);
                }
            });

            cell.addEventListener('blur', () => {
                // Optional: validate or format cell content
            });
        });
    }

    // Navigate between cells
    moveFocus(direction) {
        const allCells = Array.from(this.container.querySelectorAll('td, th'));
        const currentCell = document.activeElement;
        const currentIndex = allCells.indexOf(currentCell);

        if (currentIndex === -1) return;

        let nextIndex = direction === 'next' ? currentIndex + 1 : currentIndex - 1;
        
        if (nextIndex >= 0 && nextIndex < allCells.length) {
            allCells[nextIndex].focus();
            // Select all text in the cell
            const range = document.createRange();
            range.selectNodeContents(allCells[nextIndex]);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        }
    }

    // Move to next row
    moveToNextRow(cell) {
        const row = cell.parentElement;
        const nextRow = row.nextElementSibling;
        
        if (nextRow) {
            const firstCell = nextRow.querySelector('td, th');
            if (firstCell) firstCell.focus();
        }
    }
}
