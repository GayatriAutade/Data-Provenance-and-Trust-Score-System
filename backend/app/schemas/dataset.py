from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class DatasetBase(BaseModel):
    filename: str
    original_filename: str
    file_size: int

class DatasetCreate(DatasetBase):
    pass

class DatasetResponse(DatasetBase):
    id: int
    user_id: int
    file_hash: str
    upload_date: datetime
    last_modified: datetime
    is_owner: bool = True
    access_level: str = 'owner'

    class Config:
        from_attributes = True
