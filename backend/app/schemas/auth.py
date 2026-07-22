from pydantic import BaseModel, field_validator
import re

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    invite_code: str = ""  # 可选，匹配 TEACER_SECRET 则注册为教师

    @field_validator("username")
    @classmethod
    def validate_username(cls, v):
        if len(v) < 3 or len(v) > 20:
            raise ValueError("用户名长度需在3-20位之间")
        return v

    @field_validator("email")
    @classmethod
    def validate_email(cls, v):
        email_regex = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if not re.match(email_regex, v):
            raise ValueError("邮箱格式不正确")
        return v

    @field_validator("password")
    @classmethod
    def validate_password(cls, v):
        if len(v) < 8 or len(v) > 32:
            raise ValueError("密码长度需在8-32位之间")
        checks = [
            bool(re.search(r'[A-Z]', v)),
            bool(re.search(r'[a-z]', v)),
            bool(re.search(r'\d', v)),
            bool(re.search(r'[!@#$%^&*(),.?\":{}|<>]', v)),
        ]
        if sum(checks) < 3:
            raise ValueError("密码需包含大写字母、小写字母、数字、特殊字符中至少3种")
        return v

class LoginRequest(BaseModel):
    username: str
    password: str

class AuthResponse(BaseModel):
    token: str
    username: str
    role: str
