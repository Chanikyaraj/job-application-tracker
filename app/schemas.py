from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

ApplicationStatus = Literal["Applied", "Interviewing", "Offer", "Rejected"]


class UserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CompanyOut(BaseModel):
    id: int
    name: str
    location: str

    model_config = ConfigDict(from_attributes=True)


class ApplicationCreate(BaseModel):
    company_name: str = Field(min_length=1, max_length=150)
    location: str = Field(default="Remote", max_length=150)
    role_title: str = Field(min_length=1, max_length=150)
    status: ApplicationStatus = "Applied"
    salary_range: str | None = Field(default=None, max_length=80)
    job_url: str | None = Field(default=None, max_length=500)
    notes: str | None = None
    applied_date: date | None = None


class ApplicationUpdate(BaseModel):
    company_name: str | None = Field(default=None, min_length=1, max_length=150)
    location: str | None = Field(default=None, max_length=150)
    role_title: str | None = Field(default=None, min_length=1, max_length=150)
    status: ApplicationStatus | None = None
    salary_range: str | None = Field(default=None, max_length=80)
    job_url: str | None = Field(default=None, max_length=500)
    notes: str | None = None
    applied_date: date | None = None


class ApplicationOut(BaseModel):
    id: int
    role_title: str
    status: ApplicationStatus
    salary_range: str | None
    job_url: str | None
    notes: str | None
    applied_date: date
    updated_at: datetime
    company: CompanyOut

    model_config = ConfigDict(from_attributes=True)