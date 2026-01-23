from sqlalchemy import Column, Integer, String, ForeignKey, UniqueConstraint
from ..database import Base

class DatasetShare(Base):
    __tablename__ = "dataset_shares"
    
    id = Column(Integer, primary_key=True, index=True)
    dataset_id = Column(Integer, ForeignKey("datasets.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    access_level = Column(String, nullable=False)  # 'view' or 'edit'
    
    # Ensure a user only has one entry per dataset
    __table_args__ = (
        UniqueConstraint('dataset_id', 'user_id', name='uq_dataset_user_share'),
    )
