from pydantic import BaseModel, field_validator

class TutoringAskRequest(BaseModel):
    question: str

    @field_validator("question")
    @classmethod
    def validate_question(cls, v):
        if not v or not v.strip():
            raise ValueError("问题不能为空")
        if len(v.strip()) > 2000:
            raise ValueError("问题太长，请控制在2000字以内")
        return v.strip()
