# Full-Stack Job Application Tracker

A full-stack web application for managing job applications with JWT authentication, normalized PostgreSQL relational schemas, and a responsive JavaScript frontend.

## Tech Stack
- **Backend:** Python, FastAPI, SQLAlchemy ORM, PyJWT, bcrypt
- **Database:** PostgreSQL (3NF schema: `users`, `companies`, `applications`)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API)

## Features
- Secure user registration and login using bcrypt password hashing and JWT bearer tokens.
- Full CRUD operations for job applications with normalized company records.
- Real-time search, status filtering, and aggregated dashboard statistics.
- Interactive OpenAPI documentation at `/docs`.

## Local Setup

1. Create a PostgreSQL database:
   ```sql
   CREATE DATABASE job_tracker;