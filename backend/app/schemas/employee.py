from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

EmployeeRole = Literal["employee", "manager"]


class Profile(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    full_name: str = Field(min_length=1, max_length=100)
    designation: str = Field(min_length=1, max_length=100)
    department_id: int
    manager_id: int | None = None


class EmployeeCreate(Profile):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: EmployeeRole = "employee"


class EmployeeUpdate(Profile):
    is_active: bool = True


class EmployeeOut(Profile):
    model_config = ConfigDict(from_attributes=True)
    id: int
    employee_code: str
    email: str
    role: str
    is_active: bool
    department_name: str
