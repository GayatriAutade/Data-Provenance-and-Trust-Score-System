from datetime import datetime, timezone
import math

def calculate_trust_score(dataset, versions, verify_data):
    """
    Calculates a trust score (0-100) based on authenticity, version history, age, and file size.
    
    dataset: Dataset model object
    versions: List of DatasetVersion objects
    verify_data: Dictionary containing 'is_authentic' (bool)
    """
    score = 0
    factors = {}

    # Factor 1: Authenticity (0-25 points)
    # If data is not tampered, get full 25 points, otherwise 0
    factors['authenticity'] = 25 if verify_data.get('is_authentic') else 0
    score += factors['authenticity']

    # Factor 2: Version History Stability (0-25 points)
    # Fewer versions = more stable = higher score
    # More than 10 versions reduces trust
    version_count = len(versions) if versions else 1
    if version_count <= 2:
        factors['version'] = 25  # Original + 1 version = stable
    elif version_count <= 5:
        factors['version'] = 20  # Few modifications
    elif version_count <= 10:
        factors['version'] = 15  # Moderate modifications
    else:
        # Many modifications: reduce 2 points for each version over 10, minimum 5
        factors['version'] = max(5, 25 - (version_count - 10) * 2)
    score += factors['version']

    # Factor 3: Data Age/Recency (0-25 points)
    # Recent uploads are fresher, but too recent might be concerning
    # Optimal: uploaded within last 30 days
    upload_date = dataset.upload_date
    if upload_date.tzinfo is None:
        upload_date = upload_date.replace(tzinfo=timezone.utc)
        
    now = datetime.now(timezone.utc)
    days_since_upload = (now - upload_date).days
    
    if days_since_upload <= 7:
        factors['age'] = 25  # Very recent
    elif days_since_upload <= 30:
        factors['age'] = 23  # Recent
    elif days_since_upload <= 90:
        factors['age'] = 20  # Moderately recent
    elif days_since_upload <= 365:
        factors['age'] = 15  # Older
    else:
        factors['age'] = 10  # Very old
    score += factors['age']

    # Factor 4: File Size Consistency (0-25 points)
    file_size_mb = dataset.file_size / (1024 * 1024)
    if file_size_mb > 100:
        factors['size'] = 10  # Large file = potential concern
    elif file_size_mb > 50:
        factors['size'] = 15
    elif file_size_mb > 10:
        factors['size'] = 20
    else:
        factors['size'] = 25  # Reasonable file size
    score += factors['size']

    # Bonus: If data has been stable (no recent changes)
    if len(versions) > 1:
        last_version = versions[0] # Assuming sorted by version number desc or created_at desc
        last_mod_date = last_version.created_at
        if last_mod_date.tzinfo is None:
            last_mod_date = last_mod_date.replace(tzinfo=timezone.utc)
            
        days_since_modified = (now - last_mod_date).days
        
        if days_since_modified > 30:
            score = min(100, score + 5)  # +5 bonus if not modified in 30 days

    return {
        "overall": min(100, round(score)),
        "factors": factors,
        "level": get_trust_level(score)
    }

def get_trust_level(score):
    if score >= 75: return 'HIGH'
    if score >= 50: return 'MODERATE'
    if score >= 25: return 'LOW'
    return 'CRITICAL'
