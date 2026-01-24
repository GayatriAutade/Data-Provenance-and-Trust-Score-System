# DataProve - Data Provenance & Trust Score Engine

A comprehensive data integrity and trust management system that ensures dataset authenticity, tracks changes transparently, and generates trust scores through cryptographic verification.

## Overview

DataProve is a full-stack application designed to address critical data governance challenges by providing:
- **Data Provenance Tracking**: Complete audit trail of all dataset modifications
- **Version Control**: Maintain multiple dataset versions with detailed change history
- **Trust Scoring**: Automated trust assessment based on data authenticity and stability
- **Data Verification**: Cryptographic hash validation to detect tampering
- **Collaborative Access**: Secure sharing with granular access control (view/edit)

## Features

### Core Features
- ✅ **User Authentication**: Secure signup and login system with JWT tokens
- ✅ **Dataset Upload**: Support for CSV, JSON, and XLSX file formats (up to 10MB)
- ✅ **Version Control**: Create and manage multiple dataset versions with change descriptions
- ✅ **Change Tracking**: Detailed diff visualization showing added/removed lines
- ✅ **Data Verification**: Hash-based authenticity verification with tamper detection
- ✅ **Trust Scoring**: Multi-factor trust assessment (authenticity, history, stability, age)
- ✅ **PDF Reports**: Generate comprehensive provenance reports with change logs
- ✅ **Data Sharing**: Share datasets with collaborators via email (view/edit permissions)
- ✅ **Account Menu**: Quick access to user email from any page
- ✅ **Timeline View**: Interactive timeline showing all version changes and modifications

### Technical Features
- Responsive UI design for desktop and mobile
- Real-time change detection and visualization
- Optimized diff display for large files
- Sticky navigation with persistent user session
- Error handling and user feedback

## Tech Stack

### Backend
- **Framework**: FastAPI (Python web framework)
- **Database**: SQLite (with SQLAlchemy ORM)
- **Authentication**: JWT tokens with cryptographic hashing
- **File Processing**: CSV/JSON/XLSX/PDF parsing and validation
- **Hash Generation**: SHA-256 for data integrity verification

### Frontend
- **HTML5**: Semantic structure
- **CSS3**: Modern styling with responsive design
- **Vanilla JavaScript**: No framework dependencies (pure JS)
- **PDF Generation**: jsPDF library for report generation
- **REST API**: Fetch-based API communication

## Project Structure

```
PU-Code-Hackathon/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── auth.py          # Authentication endpoints
│   │   │   └── dataset.py       # Dataset CRUD operations
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── dataset.py
│   │   │   ├── dataset_version.py
│   │   │   └── dataset_share.py
│   │   ├── schemas/             # Pydantic models
│   │   ├── utils/               # Helper functions
│   │   ├── config.py
│   │   ├── database.py
│   │   └── main.py              # FastAPI app setup
│   └── __init__.py
│
├── frontend/
│   ├── css/
│   │   ├── style.css            # Upload page styles
│   │   ├── dashboard.css        # Dashboard styles
│   │   ├── edit-dataset.css     # Editor styles
│   │   ├── timeline.css         # Timeline styles
│   │   ├── trust-score.css      # Trust score styles
│   │   ├── verify-dataset.css   # Verification styles
│   │   └── auth.css             # Login/Signup styles
│   │
│   ├── js/
│   │   ├── api.js               # API client and utilities
│   │   ├── auth.js              # Authentication logic
│   │   ├── dashboard.js         # Dashboard functionality
│   │   ├── timeline.js          # Timeline rendering
│   │   ├── report.js            # PDF report generation
│   │   ├── trust-score.js       # Trust score calculation
│   │   ├── verify-dataset.js    # Verification logic
│   │   ├── csv-parser.js        # CSV parsing and editing
│   │   ├── fileupload.js        # File upload handling
│   │   └── dataset-details.js   # Dataset details page
│   │
│   ├── index.html               # Login page
│   ├── signup.html              # Registration page
│   ├── dashboard.html           # Main dashboard
│   ├── upload.html              # Upload interface
│   ├── dataset.html             # Dataset details
│   ├── edit-dataset.html        # Dataset editor
│   ├── timeline.html            # Version timeline
│   ├── trust-score.html         # Trust score display
│   ├── verify-dataset.html      # Verification results
│   ├── share.html               # Dataset sharing
│   └── report.html              # PDF report
│
└── uploads/                     # Uploaded dataset storage
```

## Installation & Setup

### Prerequisites
- Python 3.8+
- pip (Python package manager)
- Modern web browser (Chrome, Firefox, Safari, Edge)

### Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
   
   Key dependencies:
   - fastapi
   - uvicorn
   - sqlalchemy
   - pydantic
   - python-jose
   - passlib
   - openpyxl
   - pandas

3. **Initialize database:**
   The database initializes automatically on first run.

### Running the Application

**Start the backend server:**
```bash
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The application will be available at: **http://127.0.0.1:8000**

## Usage Guide

### 1. **User Registration & Login**
- Click "Sign Up" to create a new account
- Enter email and password
- Login with credentials to access the dashboard

### 2. **Upload Dataset**
- Click "Upload Dataset" button
- Drag & drop or browse for CSV, JSON, or XLSX files
- File is processed and stored with initial hash

### 3. **View Dataset**
- Navigate to dashboard to see all datasets
- Click dataset to view details and available actions

### 4. **Edit Dataset**
- Open dataset and click "Edit"
- Modify content in table or text editor
- Add change description and click "Save Changes"
- New version is created automatically

### 5. **View Timeline**
- Click "Timeline" to see all versions
- View diffs showing added (green) and removed (red) lines
- Track change history with timestamps and user info

### 6. **Verify Data**
- Click "Verify Dataset" to check integrity
- System compares current hash with original upload hash
- Displays tamper alerts if mismatches detected

### 7. **Check Trust Score**
- View trust score based on:
  - **Authenticity**: Hash verification status
  - **Version History**: Number of changes tracked
  - **Stability**: Frequency of modifications
  - **Age**: Time since upload

### 8. **Share Dataset**
- Click "Share" button
- Enter collaborator email and select access level
- Grant "View Only" or "Edit" permissions
- Collaborators can access shared datasets

### 9. **Generate Report**
- Click "Generate Report"
- PDF includes dataset info, trust score, and full provenance log
- Shows all modifications with timestamps and change descriptions

### 10. **Account Menu**
- Click 👤 icon in navbar to view logged-in email
- Available on all pages

## API Endpoints

### Authentication
- `POST /auth/signup` - Create new user account
- `POST /auth/login` - User login (returns JWT token)
- `GET /auth/me` - Get current user information

### Datasets
- `GET /datasets` - List all user datasets
- `POST /datasets/upload` - Upload new dataset
- `GET /datasets/{id}` - Get dataset details
- `GET /datasets/{id}/versions` - Get version history
- `POST /datasets/{id}/save-version` - Save new version
- `GET /datasets/{id}/verify` - Verify dataset integrity
- `GET /datasets/{id}/trust-score` - Calculate trust score
- `POST /datasets/{id}/share` - Share dataset with user

## Key Improvements Made

### Issue Fixes
1. **PDF Report Quality**: Fixed overlapping text in provenance logs with proper column widths
2. **Dashboard Layout**: Resolved duplicate content sections and visibility issues
3. **Timeline Optimization**: Filtered diff display to show only changed lines (not full file)
4. **Approval System**: Removed unnecessary approval workflow for simplified collaboration
5. **Account Menu**: Added user email dropdown accessible from all pages
6. **Dropdown Display**: Fixed z-index and overflow issues for proper dropdown visibility

## File Upload Requirements
- **Formats Supported**: CSV, JSON, XLSX
- **Maximum Size**: 10MB
- **Supported Characters**: UTF-8

## Security Features
- JWT-based authentication with secure token storage
- Password hashing with bcrypt
- CORS middleware for cross-origin requests
- Input validation and sanitization
- Cryptographic hash verification for data integrity

## Browser Compatibility
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Development Notes

### Running with Hot Reload
The backend uses `--reload` flag for automatic restart on code changes during development.

### Database
SQLite database is stored in the project root and created automatically. For production, consider migrating to PostgreSQL.

### Static Files
Frontend files are served from the `frontend/` directory through FastAPI's static files mounting.

## Contributing
To make changes:
1. Modify backend code in `backend/app/`
2. Modify frontend files in `frontend/` (HTML, CSS, JS)
3. Restart backend server if needed
4. Clear browser cache if CSS/JS updates don't appear

## Future Enhancements
- User roles and permissions (admin, viewer, editor)
- Batch upload functionality
- Advanced search and filtering
- Data lineage visualization
- Integration with external data sources
- Automated compliance reporting
- Real-time collaboration features

## Support
For issues or questions:
1. Check browser console (F12) for error messages
2. Verify backend is running on `http://127.0.0.1:8000`
3. Ensure database is initialized
4. Clear localStorage if authentication issues occur

## License
This project is part of the PU Code Hackathon.
