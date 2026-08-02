import uuid
import os
from typing import Optional
from datetime import timedelta

from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field

import firebase_admin
from firebase_admin import credentials as firebase_credentials
from firebase_admin import auth as firebase_auth

from app.core.config import settings
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
)
from app.db.database import get_db_connection

router = APIRouter(prefix="/auth", tags=["Authentication"])

security = HTTPBearer()

# ── Firebase Admin SDK Initialization ──────────────────────────────────────
firebase_app = None
if settings.USE_FIREBASE:
    if os.path.exists(settings.FIREBASE_CREDENTIALS_PATH):
        try:
            # Initialize default app if not already initialized
            try:
                firebase_app = firebase_admin.get_app()
            except ValueError:
                cred = firebase_credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
                firebase_app = firebase_admin.initialize_app(cred, {
                    "storageBucket": settings.FIREBASE_STORAGE_BUCKET
                })
            print("Firebase Admin initialized successfully.")
        except Exception as e:
            print(f"Error initializing Firebase Admin SDK: {e}")
    else:
        print(f"Firebase credentials not found at {settings.FIREBASE_CREDENTIALS_PATH}. Firebase authentication will fail if enabled.")


# ── Pydantic Schemas ──────────────────────────────────────────────────────────

class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, example="Alice Johnson")
    email: EmailStr = Field(..., example="alice@acme.com")
    password: Optional[str] = Field(None, min_length=6, example="SecurePass123")
    organization: Optional[str] = Field("", example="ACME Corp")
    role: Optional[str] = Field("Auditor", example="Chief Compliance Officer")


class LoginRequest(BaseModel):
    email: EmailStr = Field(..., example="alice@acme.com")
    password: Optional[str] = Field(None, example="SecurePass123")


class UserProfile(BaseModel):
    id: str
    name: str
    email: str
    organization: str
    role: str


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile


# ── Dependency: get current user from token ───────────────────────────────────

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> UserProfile:
    token = credentials.credentials
    user_id = None
    email = None

    if settings.USE_FIREBASE:
        try:
            decoded_token = firebase_auth.verify_id_token(token)
            user_id = decoded_token.get("uid")
            email = decoded_token.get("email")
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Invalid or expired Firebase token: {str(e)}",
                headers={"WWW-Authenticate": "Bearer"},
            )
    else:
        payload = decode_access_token(token)
        if payload is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token payload is missing user ID."
        )

    conn = get_db_connection()
    row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    conn.close()

    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User profile not registered in database."
        )

    return UserProfile(
        id=row["id"],
        name=row["name"],
        email=row["email"],
        organization=row["organization"],
        role=row["role"],
    )


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/signup", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def signup(body: SignupRequest, credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))):
    """
    Register a new user account profile in SQLite.
    If using Firebase, the frontend passes the Firebase ID Token in the Authorization header.
    """
    conn = get_db_connection()
    
    user_id = None
    email = body.email
    hashed = ""

    if settings.USE_FIREBASE:
        if not credentials:
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Bearer Firebase ID Token required in Authorization header for signup when Firebase is active."
            )
        try:
            decoded_token = firebase_auth.verify_id_token(credentials.credentials)
            user_id = decoded_token.get("uid")
            email = decoded_token.get("email", body.email)
            hashed = "firebase"
        except Exception as e:
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Firebase signup verification failed: {str(e)}"
            )
    else:
        user_id = str(uuid.uuid4())
        if not body.password:
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Password is required for local database authentication."
            )
        hashed = hash_password(body.password)

    # Check email uniqueness
    existing = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        # If Firebase is active, link the existing account to their Firebase user ID (uid)
        if settings.USE_FIREBASE:
            db_row = dict(existing)
            updated_name = body.name or db_row.get("name") or "Google Operator"
            updated_org = body.organization or db_row.get("organization") or ""
            updated_role = body.role or db_row.get("role") or "Auditor"

            conn.execute(
                "UPDATE users SET id = ?, name = ?, organization = ?, role = ? WHERE email = ?",
                (user_id, updated_name, updated_org, updated_role, email)
            )
            conn.commit()
            conn.close()
            return AuthResponse(
                access_token=credentials.credentials,
                user=UserProfile(
                    id=user_id,
                    name=updated_name,
                    email=email,
                    organization=updated_org,
                    role=updated_role
                )
            )
        else:
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists."
            )

    conn.execute(
        "INSERT INTO users (id, name, email, hashed_password, organization, role) VALUES (?, ?, ?, ?, ?, ?)",
        (user_id, body.name, email, hashed, body.organization or "", body.role or "Auditor"),
    )
    conn.commit()
    conn.close()

    # Access token returned to frontend
    token = credentials.credentials if settings.USE_FIREBASE and credentials else create_access_token({"sub": user_id})

    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=user_id,
            name=body.name,
            email=email,
            organization=body.organization or "",
            role=body.role or "Auditor",
        ),
    )


@router.post("/login", response_model=AuthResponse)
def login(body: LoginRequest, credentials: Optional[HTTPAuthorizationCredentials] = Depends(HTTPBearer(auto_error=False))):
    """
    Authenticate user credentials.
    If using Firebase, the frontend passes the Firebase ID Token in the Authorization header.
    """
    conn = get_db_connection()
    user_id = None
    email = body.email

    if settings.USE_FIREBASE:
        if not credentials:
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Bearer Firebase ID Token required in Authorization header for login when Firebase is active."
            )
        try:
            decoded_token = firebase_auth.verify_id_token(credentials.credentials)
            user_id = decoded_token.get("uid")
            email = decoded_token.get("email", body.email)
        except Exception as e:
            conn.close()
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Firebase login verification failed: {str(e)}"
            )
            
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        conn.close()
        if not row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Firebase user profile not registered in local database. Please sign up first."
            )
        token = credentials.credentials
    else:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (body.email,)).fetchone()
        conn.close()
        if not row or not verify_password(body.password or "", row["hashed_password"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        user_id = row["id"]
        token = create_access_token({"sub": user_id})

    return AuthResponse(
        access_token=token,
        user=UserProfile(
            id=row["id"] if not settings.USE_FIREBASE else user_id,
            name=row["name"],
            email=row["email"] if not settings.USE_FIREBASE else email,
            organization=row["organization"],
            role=row["role"],
        ),
    )


@router.get("/me", response_model=UserProfile)
def get_me(current_user: UserProfile = Depends(get_current_user)):
    """Return the authenticated user's profile. Requires Bearer token (Firebase or local JWT)."""
    return current_user


@router.post("/logout")
def logout():
    """Client-side logout — instructs client to discard the token."""
    return {"message": "Successfully logged out. Please discard your access token."}
