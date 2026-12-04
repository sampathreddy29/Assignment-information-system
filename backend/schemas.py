from pydantic import BaseModel, ConfigDict, Field

import re

from pydantic import field_validator


from datetime import datetime
from typing import Literal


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



class ProductBase(BaseModel):
    sku: str
    name: str = Field(min_length=1, max_length=100)
    unit_price: float = Field(ge=0, le=1000000)
    reorder_level: int = Field(ge=0, le=1000000)
    location_id: int = Field(gt=0)

    @field_validator("sku")
    @classmethod
    def clean_sku(cls, v: str) -> str:
        v = v.strip().upper()
        if not (3 <= len(v) <= 20) or not CODE_RE.match(v):
            raise ValueError("SKU must be 3-20 characters: letters, numbers, hyphen")
        return v

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Must not be blank")
        return v

    @field_validator("unit_price")
    @classmethod
    def round_price(cls, v: float) -> float:
        return round(v, 2)


class ProductCreate(ProductBase):
    quantity: int = Field(ge=0, le=1000000)


class ProductUpdate(ProductBase):
    pass


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    sku: str
    name: str
    unit_price: float
    quantity: int
    reorder_level: int
    location_id: int
    location_code: str




class MovementIn(BaseModel):
    product_id: int = Field(gt=0)
    movement_type: Literal["IN", "OUT"]
    quantity: int = Field(gt=0, le=1000000)
    note: str = Field(default="", max_length=200)

    @field_validator("note")
    @classmethod
    def strip_note(cls, v: str) -> str:
        return v.strip()


class MovementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    product_id: int
    product_sku: str
    product_name: str
    movement_type: str
    quantity: int
    note: str
    username: str
    created_at: datetime