from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text, Index, Enum
from datetime import datetime, timezone
from ..database import Base
import enum

class ChangeRequestStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class ChangeRequest(Base):
    __tablename__ = "change_requests"
    
    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False, index=True)
    requested_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    change_description = Column(String, nullable=True)
    status = Column(Enum(ChangeRequestStatus), default=ChangeRequestStatus.PENDING, index=True)
    requested_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    rejection_reason = Column(String, nullable=True)
    
    __table_args__ = (
        Index('idx_dataset_id_status', 'dataset_id', 'status'),
    )
