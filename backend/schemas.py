from pydantic import BaseModel, ConfigDict, Field

import re

from pydantic import field_validator

CODE_RE = re.compile(r"^[A-Z0-9-]+$")

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=30, pattern=r"^[A-Za-z0-9_]+$")
    password: str = Field(min_length=6, max_length=100)


class UserLogin(BaseModel):
    username: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    role: str


class RoleUpdate(BaseModel):
    role: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut




class LocationIn(BaseModel):
    code: str
    description: str = Field(default="", max_length=100)

    @field_validator("code")
    @classmethod
    def clean_code(cls, v: str) -> str:
        v = v.strip().upper()
        if not (2 <= len(v) <= 20) or not CODE_RE.match(v):
            raise ValueError("Code must be 2-20 characters: letters, numbers, hyphen")
        return v

    @field_validator("description")
    @classmethod
    def strip_description(cls, v: str) -> str:
        return v.strip()


class LocationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    description: str