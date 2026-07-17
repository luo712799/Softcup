from pydantic import BaseModel
from typing import Optional

class ProfileChatRequest(BaseModel):
    message: str
