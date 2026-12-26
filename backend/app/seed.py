"""Demo data taken from the design. Safe to run twice. Run: python -m app.seed"""

from sqlalchemy import select

from .db import SessionLocal
from .models import Ambulance, Doctor, HealthPackage


def rows() -> list:
    return [
        Doctor(name="Dr. Ramesh Nair", specialty="General Medicine", room="Room 102"),
        Doctor(name="Dr. Priya Menon", specialty="Internal Medicine", room="Room 105"),
        Ambulance(
            name="Unit ALS-04 - Cardiac ICU", driver="Demo Driver A", paramedic="Demo Paramedic A", eta_minutes=8
        ),
        Ambulance(name="Unit BLS-02 - Rapid Van", driver="Demo Driver B", paramedic="Demo Paramedic B", eta_minutes=14),
        HealthPackage(
            title="Comprehensive Full Body Checkup",
            subtitle="Home sample pickup, reports online",
            description="Includes complete blood count, fasting sugar, lipid profile, liver and kidney panels, "
            "and thyroid screening.",
            badge="72 TESTS INCLUDED",
            tone="blue",
        ),
        HealthPackage(
            title="Essential Preventive Screening",
            subtitle="Clinic or home visit, fasting required",
            description="Core blood diagnostics, vitamin deficiency check, HbA1c, and a physician review.",
            badge="45 TESTS INCLUDED",
            tone="green",
        ),
    ]


def main() -> None:
    with SessionLocal() as db:
        for row in rows():
            key = "title" if isinstance(row, HealthPackage) else "name"
            column = getattr(type(row), key)
            if not db.scalar(select(type(row)).where(column == getattr(row, key))):
                db.add(row)
        db.commit()


if __name__ == "__main__":
    main()
