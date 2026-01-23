// Check authentication and redirect if necessary
function checkAuth() {
    const path = window.location.pathname.toLowerCase();
    // Now index.html is the login page (guest page)
    const isGuestPage = path === '/' || path.endsWith('/') || path.includes('index.html') || path.includes('signup.html');
    const authenticated = isAuthenticated();

    if (isGuestPage && authenticated) {
        window.location.href = 'upload.html';
    } else if (!isGuestPage && !authenticated) {
        window.location.href = 'index.html';
    }
}

// Run auth check on page load
document.addEventListener('DOMContentLoaded', checkAuth);

// Handle Login Form
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const errorMessage = document.getElementById('errorMessage');
        
        try {
            const response = await api.login(email, password);
            setAuthToken(response.access_token);
            window.location.href = '/upload.html';
        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.classList.add('show');
        }
    });
}

// Handle Signup Form
const signupForm = document.getElementById('signupForm');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const errorMessage = document.getElementById('errorMessage');
        
        // Validate passwords match
        if (password !== confirmPassword) {
            errorMessage.textContent = 'Passwords do not match';
            errorMessage.classList.add('show');
            return;
        }
        
        try {
            await api.signup(email, password);
            // Auto login after signup
            const loginResponse = await api.login(email, password);
            setAuthToken(loginResponse.access_token);
            window.location.href = '/upload.html';
        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.classList.add('show');
        }
    });
}