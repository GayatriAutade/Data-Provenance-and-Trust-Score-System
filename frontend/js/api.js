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