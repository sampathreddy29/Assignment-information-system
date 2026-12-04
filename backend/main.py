
from contextlib import asynccontextmanager
from typing import Literal
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager, joinedload

from auth import (
    create_token,
    get_current_user,
    hash_password,
    require_manager,
    verify_password,
)
from database import Base, engine, get_db
from models import Location, Product, StockMovement, User
from schemas import (
    LocationIn,
    LocationOut,
    MovementIn,
    MovementOut,
    ProductCreate,
    ProductOut,
    ProductUpdate,
    RoleUpdate,
    TokenOut,
    UserCreate,
    UserLogin,
    UserOut,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Warehouse Management System", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^http://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_methods=["*"],
    allow_headers=["*"],
)



def load_product(db: Session, product_id: int) -> Product | None:
    return db.scalar(
        select(Product)
        .options(joinedload(Product.location))
        .where(Product.id == product_id)
    )


def load_movement(db: Session, movement_id: int) -> StockMovement | None:
    return db.scalar(
        select(StockMovement)
        .options(joinedload(StockMovement.product), joinedload(StockMovement.user))
        .where(StockMovement.id == movement_id)
    )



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



SORT_COLUMNS = {
    "sku": Product.sku,
    "name": Product.name,
    "location": Location.code,
    "unit_price": Product.unit_price,
    "quantity": Product.quantity,
    "reorder_level": Product.reorder_level,
}


@app.get("/products", response_model=list[ProductOut])
def list_products(
    q: str | None = None,
    location_id: int | None = None,
    low_only: bool = False,
    sort_by: Literal[
        "sku", "name", "location", "unit_price", "quantity", "reorder_level"
    ] = "name",
    order: Literal["asc", "desc"] = "asc",
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    stmt = (
        select(Product)
        .join(Product.location)
        .options(contains_eager(Product.location))
    )
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Product.name.ilike(like), Product.sku.ilike(like)))
    if location_id:
        stmt = stmt.where(Product.location_id == location_id)
    if low_only:
        stmt = stmt.where(Product.quantity <= Product.reorder_level)
    column = SORT_COLUMNS[sort_by]
    stmt = stmt.order_by(column.desc() if order == "desc" else column.asc())
    return db.scalars(stmt).all()


@app.get("/products/{product_id}", response_model=ProductOut)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    product = load_product(db, product_id)
    if product is None:
        raise HTTPException(404, "Product not found")
    return product


@app.post("/products", response_model=ProductOut, status_code=201)
def create_product(
    data: ProductCreate,
    db: Session = Depends(get_db),
    manager: User = Depends(require_manager),
):
    if db.get(Location, data.location_id) is None:
        raise HTTPException(400, "Location does not exist")
    if db.scalar(select(Product).where(Product.sku == data.sku)):
        raise HTTPException(409, "A product with this SKU already exists")
    product = Product(**data.model_dump(), created_by=manager.id)
    db.add(product)
    try:
        db.flush()  
        if data.quantity > 0:
            db.add(
                StockMovement(
                    product_id=product.id,
                    user_id=manager.id,
                    movement_type="IN",
                    quantity=data.quantity,
                    note="Initial stock",
                )
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Could not save product (integrity error)")
    return load_product(db, product.id)


@app.put("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    data: ProductUpdate,
    db: Session = Depends(get_db),
    _m: User = Depends(require_manager),
):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(404, "Product not found")
    if db.get(Location, data.location_id) is None:
        raise HTTPException(400, "Location does not exist")
    clash = db.scalar(
        select(Product).where(Product.sku == data.sku, Product.id != product_id)
    )
    if clash:
        raise HTTPException(409, "A product with this SKU already exists")
    for field, value in data.model_dump().items():
        setattr(product, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Could not save product (integrity error)")
    return load_product(db, product_id)


@app.delete("/products/{product_id}", status_code=204)
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
    _m: User = Depends(require_manager),
):
    product = db.get(Product, product_id)
    if product is None:
        raise HTTPException(404, "Product not found")
    count = db.scalar(
        select(func.count(StockMovement.id)).where(StockMovement.product_id == product_id)
    )
    if count:
        raise HTTPException(
            409, f"Cannot delete: product has {count} stock movement(s) on record"
        )
    db.delete(product)
    db.commit()
    return Response(status_code=204)


@app.get("/movements", response_model=list[MovementOut])
def list_movements(
    product_id: int | None = None,
    movement_type: Literal["IN", "OUT"] | None = None,
    limit: int = 200,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    stmt = select(StockMovement).options(
        joinedload(StockMovement.product), joinedload(StockMovement.user)
    )
    if product_id:
        stmt = stmt.where(StockMovement.product_id == product_id)
    if movement_type:
        stmt = stmt.where(StockMovement.movement_type == movement_type)
    stmt = stmt.order_by(StockMovement.id.desc()).limit(max(1, min(limit, 500)))
    return db.scalars(stmt).all()


@app.post("/movements", response_model=MovementOut, status_code=201)
def record_movement(
    data: MovementIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    product = db.get(Product, data.product_id)
    if product is None:
        raise HTTPException(404, "Product not found")

    if data.movement_type == "OUT":
        if data.quantity > product.quantity:
            raise HTTPException(
                409, f"Insufficient stock: only {product.quantity} unit(s) available"
            )
        product.quantity -= data.quantity
    else:
        product.quantity += data.quantity

    movement = StockMovement(
        product_id=product.id,
        user_id=user.id,
        movement_type=data.movement_type,
        quantity=data.quantity,
        note=data.note,
    )
    db.add(movement)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Could not record movement (integrity error)")
    return load_movement(db, movement.id)


@app.get("/reports/summary")
def summary_report(db: Session = Depends(get_db), _m: User = Depends(require_manager)):
    totals = db.execute(
        select(
            func.count(Product.id),
            func.coalesce(func.sum(Product.quantity), 0),
            func.coalesce(func.sum(Product.quantity * Product.unit_price), 0.0),
        )
    ).one()

    out_of_stock = db.scalar(
        select(func.count(Product.id)).where(Product.quantity == 0)
    )

    by_location = db.execute(
        select(
            Location.code,
            func.count(Product.id),
            func.coalesce(func.sum(Product.quantity), 0),
            func.coalesce(func.sum(Product.quantity * Product.unit_price), 0.0),
        )
        .outerjoin(Product, Product.location_id == Location.id)
        .group_by(Location.id)
        .order_by(Location.code)
    ).all()

    movement_rows = db.execute(
        select(
            StockMovement.movement_type,
            func.coalesce(func.sum(StockMovement.quantity), 0),
        ).group_by(StockMovement.movement_type)
    ).all()
    moved = {r[0]: r[1] for r in movement_rows}

    low_stock = db.scalars(
        select(Product)
        .options(joinedload(Product.location))
        .where(Product.quantity <= Product.reorder_level)
        .order_by(Product.quantity.asc(), Product.name.asc())
    ).all()

    return {
        "total_products": totals[0],
        "total_units": totals[1],
        "inventory_value": round(totals[2], 2),
        "out_of_stock": out_of_stock,
        "units_in": moved.get("IN", 0),
        "units_out": moved.get("OUT", 0),
        "by_location": [
            {"location": r[0], "products": r[1], "units": r[2], "value": round(r[3], 2)}
            for r in by_location
        ],
        "low_stock": [
            {
                "id": p.id,
                "sku": p.sku,
                "name": p.name,
                "location": p.location.code,
                "quantity": p.quantity,
                "reorder_level": p.reorder_level,
            }
            for p in low_stock
        ],
    }




STATIC_DIR = Path(__file__).parent / "static"

app.mount(
    "/assets",
    StaticFiles(directory=STATIC_DIR / "assets"),
    name="assets"
)

@app.get("/{full_path:path}")
async def serve_react(full_path: str):
    return FileResponse(STATIC_DIR / "index.html")