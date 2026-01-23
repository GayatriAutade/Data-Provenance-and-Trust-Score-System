from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..models.dataset import Dataset
from ..models.dataset_version import DatasetVersion
from ..models.user import User
from ..schemas.dataset import DatasetResponse
from ..utils.auth_utils import get_current_user
from ..utils.hash_generator import generate_file_hash
from ..utils.diff_utils import get_diff_summary
import os
import shutil
from datetime import datetime, timezone
from pydantic import BaseModel

router = APIRouter(prefix="/datasets", tags=["Datasets"])

UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

class EditDatasetRequest(BaseModel):
    content: str
    description: str = "Manual edit"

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
    """Get all datasets for current user"""
    datasets = db.query(Dataset).filter(Dataset.user_id == current_user.id).order_by(Dataset.upload_date.desc()).all()
    return datasets

@router.get("/{dataset_id}", response_model=DatasetResponse)
def get_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Get a specific dataset"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    return dataset

@router.put("/{dataset_id}", response_model=DatasetResponse)
async def update_dataset(
    dataset_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update/edit an existing dataset"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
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
    """Delete a dataset"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    try:
        # Delete file from disk
        if os.path.exists(dataset.file_path):
            os.remove(dataset.file_path)
        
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
    """Get dataset file content for editing - with size limit"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Limit file size to 10MB for in-browser editing
    MAX_EDIT_SIZE = 10 * 1024 * 1024
    if dataset.file_size > MAX_EDIT_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large to edit in browser (Max 10MB). Current size: {dataset.file_size / 1024 / 1024:.2f}MB"
        )
    
    try:
        # Try UTF-8 first (most common)
        try:
            with open(dataset.file_path, "r", encoding="utf-8") as f:
                content = f.read()
        except UnicodeDecodeError:
            # Try other common encodings
            for encoding in ["latin-1", "iso-8859-1", "cp1252", "utf-16"]:
                try:
                    with open(dataset.file_path, "r", encoding=encoding) as f:
                        content = f.read()
                    break
                except UnicodeDecodeError:
                    continue
            else:
                # If all encodings fail, read as binary and decode with errors ignored
                with open(dataset.file_path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
        
        return {
            "id": dataset.id,
            "filename": dataset.original_filename,
            "content": content,
            "file_type": dataset.original_filename.split('.')[-1].lower()
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to read file: {str(e)}"
        )

@router.post("/{dataset_id}/save-version")
def save_dataset_version(
    dataset_id: int,
    request: EditDatasetRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Save a new version of dataset with change tracking"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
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
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
    # Only get version metadata, not full content
    versions = db.query(
        DatasetVersion.id,
        DatasetVersion.version_number,
        DatasetVersion.change_description,
        DatasetVersion.created_at,
        DatasetVersion.created_by
    ).filter(
        DatasetVersion.dataset_id == dataset_id
    ).order_by(DatasetVersion.version_number.desc()).all()
    
    return [{
        "version_number": v.version_number,
        "change_description": v.change_description,
        "created_at": v.created_at,
        "created_by": v.created_by
    } for v in versions]

@router.get("/{dataset_id}/verify")
def verify_dataset(
    dataset_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Verify if dataset has been tampered with"""
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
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
    dataset = db.query(Dataset).filter(
        Dataset.id == dataset_id,
        Dataset.user_id == current_user.id
    ).first()
    
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )
    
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
