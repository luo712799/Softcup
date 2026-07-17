from pydantic import BaseModel
from typing import Optional

from typing import Optional

class ProgressUpdate(BaseModel):
    progress: float
    steps: Optional[list[dict]] = None  # 可选：更新步骤状态
