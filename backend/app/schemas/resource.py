from pydantic import BaseModel
from typing import Optional

class ResourceGenerateRequest(BaseModel):
    knowledge_points: list[str]
    resource_types: list[str]
    difficulty: str = "intermediate"
    count: int = 3  # 每类资源生成数量，默认3份

class ResourceListQuery(BaseModel):
    resource_type: Optional[str] = None
    difficulty: Optional[str] = None
    page: int = 1
    page_size: int = 20
