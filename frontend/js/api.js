const API_BASE_URL = '';

const api = {
    // Auth endpoints
    signup: async (email, password) => {
        try {
            const response = await fetch(`/auth/signup`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email, password }),
            });
            
            if (!response.ok) {
                let errorMessage = 'Signup failed';
                try {
                    const error = await response.json();
                    errorMessage = error.detail || errorMessage;
                } catch (e) {
                    errorMessage = `HTTP ${response.status}`;
                }
                throw new Error(errorMessage);
            }
            
            return await response.json();
        } catch (error) {
            console.error('Signup error:', error);
            throw error;
        }
    },
    
    login: async (email, password) => {
        try {
            const response = await fetch(`/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ email, password }),
            });
            
            if (!response.ok) {
                let errorMessage = 'Login failed';
                try {
                    const error = await response.json();
                    errorMessage = error.detail || errorMessage;
                } catch (e) {
                    errorMessage = `HTTP ${response.status}`;
                }
                throw new Error(errorMessage);
            }
            
            return await response.json();
        } catch (error) {
            console.error('Login error:', error);
            throw error;
        }
    },
};

// Helper to get auth token from localStorage
function getAuthToken() {
    return localStorage.getItem('token');
}

// Helper to set auth token
function setAuthToken(token) {
    localStorage.setItem('token', token);
}

// Helper to remove auth token
function removeAuthToken() {
    localStorage.removeItem('token');
}

// Helper to check if user is authenticated
function isAuthenticated() {
    return !!getAuthToken();
}

// Global utility functions
function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    try {
        let normalizedDateString = dateString;
        if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
            if (dateString.includes('-') && (dateString.includes('T') || dateString.includes(' '))) {
                normalizedDateString = dateString.replace(' ', 'T') + 'Z';
            }
        }
        const date = new Date(normalizedDateString);
        if (isNaN(date.getTime())) return dateString;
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
        if (isNaN(date.getTime())) return dateString;
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    } catch (e) {
        return dateString;
    }
}

function formatTime(dateString) {
    if (!dateString) return 'N/A';
    try {
        let normalizedDateString = dateString;
        if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
            if (dateString.includes('-') && (dateString.includes('T') || dateString.includes(' '))) {
                normalizedDateString = dateString.replace(' ', 'T') + 'Z';
            }
        }
        const date = new Date(normalizedDateString);
        if (isNaN(date.getTime())) return dateString;
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return dateString;
    }
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}
