from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.database import get_db
from app.models import Application, Company, User
from app.schemas import ApplicationCreate, ApplicationOut, ApplicationUpdate

router = APIRouter(prefix="/api/applications", tags=["Applications"])


def get_or_create_company(db: Session, name: str, location: str) -> Company:
    clean_name = name.strip()
    clean_location = (location or "Remote").strip() or "Remote"

    company = (
        db.query(Company)
        .filter(
            func.lower(Company.name) == clean_name.lower(),
            func.lower(Company.location) == clean_location.lower(),
        )
        .first()
    )
    if company:
        return company

    company = Company(name=clean_name, location=clean_location)
    db.add(company)
    db.flush()
    return company


@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = (
        db.query(Application.status, func.count(Application.id))
        .filter(Application.user_id == current_user.id)
        .group_by(Application.status)
        .all()
    )
    counts = {"Applied": 0, "Interviewing": 0, "Offer": 0, "Rejected": 0}
    for app_status, count in rows:
        counts[app_status] = count
    counts["total"] = sum(counts.values())
    return counts


@router.get("", response_model=list[ApplicationOut])
def list_applications(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = (
        db.query(Application)
        .options(joinedload(Application.company))
        .join(Company)
        .filter(Application.user_id == current_user.id)
    )

    if status_filter and status_filter != "All":
        query = query.filter(Application.status == status_filter)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Application.role_title.ilike(pattern),
                Company.name.ilike(pattern),
                Company.location.ilike(pattern),
            )
        )

    return query.order_by(Application.applied_date.desc(), Application.id.desc()).all()


@router.post("", response_model=ApplicationOut, status_code=status.HTTP_201_CREATED)
def create_application(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    company = get_or_create_company(db, payload.company_name, payload.location)
    application = Application(
        user_id=current_user.id,
        company_id=company.id,
        role_title=payload.role_title.strip(),
        status=payload.status,
        salary_range=payload.salary_range.strip() if payload.salary_range else None,
        job_url=payload.job_url.strip() if payload.job_url else None,
        notes=payload.notes.strip() if payload.notes else None,
        applied_date=payload.applied_date or date.today(),
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return (
        db.query(Application)
        .options(joinedload(Application.company))
        .filter(Application.id == application.id)
        .first()
    )


@router.put("/{app_id}", response_model=ApplicationOut)
def update_application(
    app_id: int,
    payload: ApplicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = (
        db.query(Application)
        .options(joinedload(Application.company))
        .filter(Application.id == app_id, Application.user_id == current_user.id)
        .first()
    )
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    if payload.company_name is not None or payload.location is not None:
        new_name = payload.company_name or application.company.name
        new_loc = payload.location if payload.location is not None else application.company.location
        company = get_or_create_company(db, new_name, new_loc)
        application.company_id = company.id

    for field in ("role_title", "status", "salary_range", "job_url", "notes", "applied_date"):
        value = getattr(payload, field)
        if value is not None:
            setattr(application, field, value.strip() if isinstance(value, str) else value)

    db.commit()
    db.refresh(application)
    return (
        db.query(Application)
        .options(joinedload(Application.company))
        .filter(Application.id == application.id)
        .first()
    )


@router.delete("/{app_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(
    app_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = (
        db.query(Application)
        .filter(Application.id == app_id, Application.user_id == current_user.id)
        .first()
    )
    if not application:
        raise HTTPException(status_code=404, detail="Application not found")

    db.delete(application)
    db.commit()