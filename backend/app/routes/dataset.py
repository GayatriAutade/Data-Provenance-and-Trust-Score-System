from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy import or_
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.dataset import Dataset
from ..models.dataset_version import DatasetVersion
from ..models.dataset_share import DatasetShare
from ..models.user import User
from ..schemas.dataset import DatasetResponse
from ..utils.auth_utils import get_current_user
from ..utils.hash_generator import generate_file_hash
from ..utils.diff_utils import get_diff_summary, get_detailed_diff
from ..utils.trust_score import calculate_trust_score
import os
import shutil
import io
import PyPDF2
from datetime import datetime, timezone
from pydantic import BaseModel

router = APIRouter(prefix="/datasets", tags=["Datasets"])

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def extract_text_from_pdf(file_content: bytes) -> str:
    """Extract text from PDF bytes"""
    try:
        pdf_reader = PyPDF2.PdfReader(io.BytesIO(file_content))
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text() + "\n"
        return text.strip()
    except Exception as e:
        print(f"PDF extraction error: {e}")
        return ""

class EditDatasetRequest(BaseModel):
    content: str
    description: str = "Manual edit"

class ShareDatasetRequest(BaseModel):
    email: str
    access_level: str  # 'view' or 'edit'

@router.post("/{dataset_id}/share")
def share_dataset(
    dataset_id: int,
    request: ShareDatasetRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Share dataset with another user - Owner only"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found or you are not the owner")
    
    target_user = db.query(User).filter(User.email == request.email).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User with this email not found")
    
    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot share a dataset with yourself")
    
    if request.access_level not in ['view', 'edit']:
        raise HTTPException(status_code=400, detail="Invalid access level. Use 'view' or 'edit'")
    
    # Check if already shared
    existing_share = db.query(DatasetShare).filter(
        DatasetShare.dataset_id == dataset_id,
        DatasetShare.user_id == target_user.id
    ).first()
    
    if existing_share:
        existing_share.access_level = request.access_level
        db.commit()
        return {"message": "Access updated successfully"}
    
    new_share = DatasetShare(
        dataset_id=dataset_id,
        user_id=target_user.id,
        access_level=request.access_level
    )
    db.add(new_share)
    db.commit()
    return {"message": f"Dataset shared with {request.email}"}

@router.get("/{dataset_id}/shares")
def get_dataset_shares(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all users this dataset is shared with - Owner only"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found or you are not the owner")
    
    shares = db.query(DatasetShare, User.email).join(
        User, DatasetShare.user_id == User.id
    ).filter(DatasetShare.dataset_id == dataset_id).all()
    
    return [{"email": email, "access_level": share.access_level} for share, email in shares]

@router.delete("/{dataset_id}/share/{email}")
def remove_dataset_share(
    dataset_id: int,
    email: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Remove a user's access to the dataset - Owner only"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found or you are not the owner")
    
    target_user = db.query(User).filter(User.email == email).first()
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    share = db.query(DatasetShare).filter(
        DatasetShare.dataset_id == dataset_id,
        DatasetShare.user_id == target_user.id
    ).first()
    
    if not share:
        raise HTTPException(status_code=404, detail="Share not found")
    
    db.delete(share)
    db.commit()
    return {"message": "Access removed successfully"}

@router.post("/upload", response_model=DatasetResponse, status_code=status.HTTP_201_CREATED)
async def upload_dataset(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Upload a new dataset"""
    try:
        # Save file
        file_content = await file.read()
        file_hash = generate_file_hash(file_content)
        
        # Create unique filename
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_")
        filename = f"{timestamp}{file.filename}"
        file_path = os.path.join(UPLOAD_DIR, filename)
        
        # Save to disk
        with open(file_path, "wb") as f:
            f.write(file_content)
        
        # Create database entry
        dataset = Dataset(
            user_id=current_user.id,
            filename=filename,
            original_filename=file.filename,
            file_path=file_path,
            file_hash=file_hash,
            file_size=len(file_content)
        )
        db.add(dataset)
        db.commit()
        db.refresh(dataset)
        
        # Create initial version (Version 1)
        if file.filename.lower().endswith('.pdf'):
            content_str = extract_text_from_pdf(file_content)
        else:
            try:
                content_str = file_content.decode('utf-8')
            except UnicodeDecodeError:
                content_str = file_content.decode('latin-1') # Fallback for binary/other files

        initial_version = DatasetVersion(
            dataset_id=dataset.id,
            version_number=1,
            content=content_str,
            change_description="Initial version created",
            created_by=current_user.id
        )
        db.add(initial_version)
        db.commit()

        dataset.is_owner = True
        dataset.access_level = 'owner'
        return dataset
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File upload failed: {str(e)}"
        )

@router.get("/my-datasets", response_model=list[DatasetResponse])
def get_my_datasets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all datasets owned by or shared with current user"""
    # Datasets owned by user
    owned_datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).all()
    for d in owned_datasets:
        d.is_owner = True
        d.access_level = 'owner'
    
    # Datasets shared with user
    shared_entries = db.query(Dataset, DatasetShare.access_level).join(
        DatasetShare, Dataset.id == DatasetShare.dataset_id
    ).filter(DatasetShare.user_id == current_user.id).all()
    
    shared_datasets = []
    for dataset, access_level in shared_entries:
        dataset.is_owner = False
        dataset.access_level = access_level
        shared_datasets.append(dataset)
    
    all_datasets = owned_datasets + shared_datasets
    # Sort by upload date descending
    all_datasets.sort(key=lambda x: x.upload_date, reverse=True)
    return all_datasets

def get_dataset_with_access(dataset_id: int, user_id: int, db: Session, required_access: str = 'view'):
    """Helper to get dataset and check access permissions"""
    dataset = db.query(Dataset).filter(Dataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    if dataset.user_id == user_id:
        # Create a new object or modify the existing one safely
        # SQLAlchemy objects might not like adding new attributes directly if not in schema
        # but Pydantic will handle it during serialization
        dataset.is_owner = True
        dataset.access_level = 'owner'
        return dataset
    
    share = db.query(DatasetShare).filter(
        DatasetShare.dataset_id == dataset_id,
        DatasetShare.user_id == user_id
    ).first()
    
    if not share:
        raise HTTPException(status_code=403, detail="Access denied")
    
    if required_access == 'edit' and share.access_level != 'edit':
        raise HTTPException(status_code=403, detail="Edit access required")
    
    dataset.is_owner = False
    dataset.access_level = share.access_level
    return dataset

@router.get("/{dataset_id}", response_model=DatasetResponse)
def get_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific dataset"""
    return get_dataset_with_access(dataset_id, current_user.id, db, 'view')

@router.put("/{dataset_id}", response_model=DatasetResponse)
async def update_dataset(
    dataset_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update/edit an existing dataset"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'edit')
    
    try:
        # Delete old file
        if os.path.exists(dataset.file_path):
            os.remove(dataset.file_path)
        
        # Save new file
        file_content = await file.read()
        file_hash = generate_file_hash(file_content)
        
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S_")
        filename = f"{timestamp}{file.filename}"
        file_path = os.path.join(UPLOAD_DIR, filename)
        
        with open(file_path, "wb") as f:
            f.write(file_content)
        
        # Update database entry
        dataset.filename = filename
        dataset.original_filename = file.filename
        dataset.file_path = file_path
        dataset.file_hash = file_hash
        dataset.file_size = len(file_content)
        dataset.last_modified = datetime.now(timezone.utc)
        
        # Create new version
        if file.filename.lower().endswith('.pdf'):
            content_str = extract_text_from_pdf(file_content)
        else:
            try:
                content_str = file_content.decode('utf-8')
            except UnicodeDecodeError:
                content_str = file_content.decode('latin-1')

        # Get the latest version number
        latest_version = db.query(DatasetVersion).filter(
            DatasetVersion.dataset_id == dataset_id
        ).order_by(DatasetVersion.version_number.desc()).first()
        
        next_version = (latest_version.version_number + 1) if latest_version else 1
        
        new_version = DatasetVersion(
            dataset_id=dataset.id,
            version_number=next_version,
            content=content_str,
            change_description=f"File updated via upload: {file.filename}",
            created_by=current_user.id
        )
        db.add(new_version)
        
        db.commit()
        db.refresh(dataset)
        
        return dataset
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File update failed: {str(e)}"
        )

@router.delete("/{dataset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Delete a dataset - Owner only"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found or you are not the owner"
        )
    
    try:
        # Delete file from disk
        if os.path.exists(dataset.file_path):
            os.remove(dataset.file_path)
        
        # Delete associated versions
        db.query(DatasetVersion).filter(DatasetVersion.dataset_id == dataset_id).delete()
        
        # Delete associated shares
        db.query(DatasetShare).filter(DatasetShare.dataset_id == dataset_id).delete()
        
        # Delete from database
        db.delete(dataset)
        db.commit()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Dataset deletion failed: {str(e)}"
        )

@router.get("/{dataset_id}/content")
def get_dataset_content(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get latest dataset version content for editing"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'view')
    
    # Get latest version
    latest_version = db.query(DatasetVersion).filter(
        DatasetVersion.dataset_id == dataset_id
    ).order_by(DatasetVersion.version_number.desc()).first()
    
    if not latest_version:
        raise HTTPException(status_code=404, detail="No versions found for this dataset")
    
    return {
        "id": dataset.id,
        "filename": dataset.original_filename,
        "content": latest_version.content,
        "file_type": dataset.original_filename.split('.')[-1].lower()
    }

@router.post("/{dataset_id}/save-version")
def save_dataset_version(
    dataset_id: int,
    request: EditDatasetRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Save a new version of dataset with change tracking"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'edit')
    
    try:
        # Get the latest version number
        latest_version = db.query(DatasetVersion).filter(
            DatasetVersion.dataset_id == dataset_id
        ).order_by(DatasetVersion.version_number.desc()).first()
        
        next_version = (latest_version.version_number + 1) if latest_version else 1
        
        # If no custom description provided, calculate diff
        change_description = request.description
        if request.description == "Manual edit" and latest_version:
            change_description = get_diff_summary(latest_version.content, request.content)
        elif request.description == "Manual edit" and not latest_version:
            change_description = "Initial version created"
        
        # Create new version
        version = DatasetVersion(
            dataset_id=dataset_id,
            version_number=next_version,
            content=request.content,
            change_description=change_description,
            created_by=current_user.id
        )
        db.add(version)
        
        # Save to file
        with open(dataset.file_path, "w", encoding="utf-8") as f:
            f.write(request.content)
        
        # Update only last_modified and file_size, NOT the hash
        # Original hash must never change for verification to work
        dataset.file_size = len(request.content.encode('utf-8'))
        dataset.last_modified = datetime.now(timezone.utc)
        
        db.commit()
        db.refresh(version)
        
        return {
            "success": True,
            "version_number": next_version,
            "change_description": change_description,
            "message": "Changes saved successfully"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to save changes: {str(e)}"
        )

@router.get("/{dataset_id}/versions")
def get_dataset_versions(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get all versions/changes of a dataset - summary only"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'view')
    
    # Only get version metadata, not full content
    versions = db.query(
        DatasetVersion.id,
        DatasetVersion.version_number,
        DatasetVersion.change_description,
        DatasetVersion.created_at,
        DatasetVersion.created_by,
        User.email
    ).join(
        User, DatasetVersion.created_by == User.id
    ).filter(
        DatasetVersion.dataset_id == dataset_id
    ).order_by(DatasetVersion.version_number.desc()).all()
    
    return [{
        "version_number": v.version_number,
        "change_description": v.change_description,
        "created_at": v.created_at,
        "created_by": v.created_by,
        "created_by_email": v.email
    } for v in versions]

@router.get("/{dataset_id}/versions/{version_number}/diff")
def get_version_diff(
    dataset_id: int,
    version_number: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get the diff for a specific version compared to its predecessor"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'view')
    
    # Get the requested version
    current_v = db.query(DatasetVersion).filter(
        DatasetVersion.dataset_id == dataset_id,
        DatasetVersion.version_number == version_number
    ).first()
    
    if not current_v:
        raise HTTPException(status_code=404, detail="Version not found")
        
    # Get the predecessor
    prev_v = db.query(DatasetVersion).filter(
        DatasetVersion.dataset_id == dataset_id,
        DatasetVersion.version_number < version_number
    ).order_by(DatasetVersion.version_number.desc()).first()
    
    # If no predecessor, compare with empty string or handle as "Initial version"
    prev_content = prev_v.content if prev_v else ""
    
    diff = get_detailed_diff(prev_content, current_v.content)
    
    return {
        "version_number": version_number,
        "prev_version": prev_v.version_number if prev_v else None,
        "diff": diff,
        "prev_content": prev_content,
        "current_content": current_v.content
    }

@router.post("/{dataset_id}/versions/{version_number}/rollback")
def rollback_to_version(
    dataset_id: int,
    version_number: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Rollback dataset to a specific previous version"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'edit')
    
    # Get the target version
    target_v = db.query(DatasetVersion).filter(
        DatasetVersion.dataset_id == dataset_id,
        DatasetVersion.version_number == version_number
    ).first()
    
    if not target_v:
        raise HTTPException(status_code=404, detail="Version not found")
        
    # Create a new version for the rollback
    latest_v = db.query(DatasetVersion).filter(
        DatasetVersion.dataset_id == dataset_id
    ).order_by(DatasetVersion.version_number.desc()).first()
    
    next_version = (latest_v.version_number + 1) if latest_v else 1
    
    rollback_version = DatasetVersion(
        dataset_id=dataset_id,
        version_number=next_version,
        content=target_v.content,
        change_description=f"Rollback to version {version_number}",
        created_by=current_user.id
    )
    db.add(rollback_version)
    
    # Update current file on disk
    try:
        with open(dataset.file_path, "w", encoding="utf-8") as f:
            f.write(target_v.content)
            
        dataset.file_size = len(target_v.content.encode('utf-8'))
        dataset.last_modified = datetime.now(timezone.utc)
        
        db.commit()
        db.refresh(rollback_version)
        
        return {
            "success": True,
            "version_number": next_version,
            "message": f"Successfully rolled back to version {version_number}"
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Rollback failed: {str(e)}"
        )

@router.get("/{dataset_id}/verify")
def verify_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Verify if dataset has been tampered with - Owner only"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found or you are not the owner"
        )
    
    try:
        # Read current file and calculate its hash
        with open(dataset.file_path, "rb") as f:
            file_content = f.read()
        
        current_hash = generate_file_hash(file_content)
        original_hash = dataset.file_hash
        
        # Check if hashes match
        is_authentic = current_hash == original_hash
        
        # Get version count to show history
        version_count = db.query(DatasetVersion).filter(
            DatasetVersion.dataset_id == dataset_id
        ).count()
        
        return {
            "dataset_id": dataset_id,
            "filename": dataset.original_filename,
            "is_authentic": is_authentic,
            "original_hash": original_hash,
            "current_hash": current_hash,
            "upload_date": dataset.upload_date,
            "last_modified": dataset.last_modified,
            "version_count": version_count,
            "status": "AUTHENTIC" if is_authentic else "MODIFIED",
            "message": "No changes detected" if is_authentic else f"Dataset has been modified. {version_count} version(s) exist."
        }
    
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Verification failed: {str(e)}"
        )

@router.get("/{dataset_id}/download")
def download_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Download the dataset file"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'view')
    
    if not os.path.exists(dataset.file_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found on disk"
        )
    
    return FileResponse(
        path=dataset.file_path,
        filename=dataset.original_filename,
        media_type='application/octet-stream'
    )

@router.get("/{dataset_id}/trust-score")
def get_dataset_trust_score(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get the trust score for a dataset"""
    dataset = get_dataset_with_access(dataset_id, current_user.id, db, 'view')
    
    # Get verification data (we can call the verify logic here or reuse it)
    try:
        with open(dataset.file_path, "rb") as f:
            file_content = f.read()
        current_hash = generate_file_hash(file_content)
        is_authentic = current_hash == dataset.file_hash
        verify_data = {"is_authentic": is_authentic}
    except Exception:
        verify_data = {"is_authentic": False}
        
    # Get all versions
    versions = db.query(DatasetVersion).filter(
        DatasetVersion.dataset_id == dataset_id
    ).order_by(DatasetVersion.version_number.desc()).all()
    
    # Calculate score
    score_result = calculate_trust_score(dataset, versions, verify_data)
    
    return {
        "dataset_id": dataset_id,
        "score": score_result["overall"],
        "level": score_result["level"],
        "factors": score_result["factors"],
        "is_authentic": verify_data["is_authentic"]
    }
