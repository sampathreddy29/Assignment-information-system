from contextlib import asynccontextmanager

from fastapi import FastAPI

from database import Base, engine

from fastapi import Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from auth import create_token, hash_password, verify_password
from database import get_db
from models import User, Location
from schemas import TokenOut, UserCreate, UserLogin, UserOut, LocationIn, LocationOut



@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Warehouse Management System", lifespan=lifespan)



@app.post("/auth/register", response_model=UserOut, status_code=201)
def register(data: UserCreate, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.username == data.username)):
        raise HTTPException(409, "Username already taken")
    is_first = db.scalar(select(func.count(User.id))) == 0
    user = User(
        username=data.username,
        password_hash=hash_password(data.password),
        role="manager" if is_first else "staff",
    )
    db.add(user)
    db.commit()
    return user


@app.post("/auth/login", response_model=TokenOut)
def login(data: UserLogin, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.username == data.username))
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(401, "Invalid username or password")
    return TokenOut(access_token=create_token(user), user=user)


from auth import get_current_user, require_manager


@app.get("/auth/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@app.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _m: User = Depends(require_manager)):
    return db.scalars(select(User).order_by(User.username)).all()


@app.put("/users/{user_id}/role", response_model=UserOut)
def set_user_role(
    user_id: int,
    data: RoleUpdate,
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    if user_id == manager.id:
        raise HTTPException(400, "You cannot change your own role")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "User not found")
    user.role = data.role
    db.commit()
    return user




@app.get("/locations", response_model=list[LocationOut])
def list_locations(
    db: Session = Depends(get_db), _user: User = Depends(get_current_user)
):
    return db.scalars(select(Location).order_by(Location.code)).all()


@app.post("/locations", response_model=LocationOut, status_code=201)
def create_location(
    data: LocationIn,
    db: Session = Depends(get_db),
    _m: User = Depends(require_manager),
):
    if db.scalar(select(Location).where(Location.code == data.code)):
        raise HTTPException(409, "Location code already exists")
    location = Location(code=data.code, description=data.description)
    db.add(location)
    db.commit()
    return location


from fastapi import Response


@app.put("/locations/{location_id}", response_model=LocationOut)
def update_location(
    location_id: int,
    data: LocationIn,
    db: Session = Depends(get_db),
    _m: User = Depends(require_manager),
):
    location = db.get(Location, location_id)
    if location is None:
        raise HTTPException(404, "Location not found")
    clash = db.scalar(
        select(Location).where(Location.code == data.code, Location.id != location_id)
    )
    if clash:
        raise HTTPException(409, "Location code already exists")
    location.code = data.code
    location.description = data.description
    db.commit()
    return location


@app.delete("/locations/{location_id}", status_code=204)
def delete_location(
    location_id: int,
    db: Session = Depends(get_db),
    _m: User = Depends(require_manager),
):
    location = db.get(Location, location_id)
    if location is None:
        raise HTTPException(404, "Location not found")
    count = db.scalar(
        select(func.count(Product.id)).where(Product.location_id == location_id)
    )
    if count:
        raise HTTPException(
            409, f"Cannot delete: {count} product(s) are stored in this location"
        )
    db.delete(location)
    db.commit()
    return Response(status_code=204)