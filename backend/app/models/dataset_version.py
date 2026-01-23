from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Index
from datetime import datetime, timezone
from ..database import Base

class DatasetVersion(Base):
    __tablename__ = "dataset_versions"
    
    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    content = Column(Text, nullable=False)  # File content as text
    change_description = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    # Add composite index for common queries
    __table_args__ = (
        Index('idx_dataset_id_version', 'dataset_id', 'version_number'),
    )
