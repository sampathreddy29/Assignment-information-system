

from auth import hash_password, verify_password
from tests.conftest import auth_header


def test_hash_and_verify_password_round_trip():
    stored = hash_password("mypassword")
    assert verify_password("mypassword", stored) is True


def test_verify_password_rejects_wrong_password():
    stored = hash_password("mypassword")
    assert verify_password("different", stored) is False


def test_verify_password_rejects_malformed_stored_hash():
    assert verify_password("anything", "not-a-valid-hash") is False


def test_first_user_becomes_manager(client):
    res = client.post(
        "/auth/register",
        json={"username": "firstuser", "password": "secret123"},
    )
    assert res.status_code == 201
    assert res.json()["role"] == "manager"


def test_second_user_becomes_staff(client, manager_token):
    res = client.post(
        "/auth/register",
        json={"username": "seconduser", "password": "secret123"},
    )
    assert res.status_code == 201
    assert res.json()["role"] == "staff"


def test_register_rejects_duplicate_username(client):
    client.post(
        "/auth/register",
        json={"username": "dupuser", "password": "secret123"},
    )
    res = client.post(
        "/auth/register",
        json={"username": "dupuser", "password": "secret123"},
    )
    assert res.status_code == 409


def test_login_with_wrong_password_is_rejected(client, manager_token):
    res = client.post(
        "/auth/login",
        json={"username": "manager1", "password": "wrongpass"},
    )
    assert res.status_code == 401


def test_me_returns_current_user(client, manager_token):
    res = client.get("/auth/me", headers=auth_header(manager_token))
    assert res.status_code == 200
    assert res.json()["username"] == "manager1"


def test_create_location_requires_manager(client, staff_token):
    res = client.post(
        "/locations",
        json={"code": "A1", "description": "Aisle one"},
        headers=auth_header(staff_token),
    )
    assert res.status_code == 403


def test_create_and_read_location(client, manager_token):
    created = client.post(
        "/locations",
        json={"code": "A1", "description": "Aisle one"},
        headers=auth_header(manager_token),
    )
    assert created.status_code == 201

    listing = client.get("/locations", headers=auth_header(manager_token))
    assert listing.status_code == 200
    assert any(loc["code"] == "A1" for loc in listing.json())


def test_update_location(client, manager_token):
    created = client.post(
        "/locations",
        json={"code": "A1", "description": "Aisle one"},
        headers=auth_header(manager_token),
    ).json()

    res = client.put(
        f"/locations/{created['id']}",
        json={"code": "A1", "description": "Updated description"},
        headers=auth_header(manager_token),
    )
    assert res.status_code == 200
    assert res.json()["description"] == "Updated description"


def test_delete_location_blocked_when_products_exist(client, manager_token):
    loc = client.post(
        "/locations",
        json={"code": "B1", "description": "Back store"},
        headers=auth_header(manager_token),
    ).json()

    client.post(
        "/products",
        json={
            "sku": "SKU-001",
            "name": "Widget",
            "unit_price": 9.99,
            "quantity": 1,
            "reorder_level": 5,
            "location_id": loc["id"],
        },
        headers=auth_header(manager_token),
    )

    res = client.delete(
        f"/locations/{loc['id']}", headers=auth_header(manager_token)
    )
    assert res.status_code == 409


def _make_location(client, token, code="A1"):
    return client.post(
        "/locations",
        json={"code": code, "description": "test location"},
        headers=auth_header(token),
    ).json()


def test_create_product_with_invalid_location_is_rejected(client, manager_token):
    res = client.post(
        "/products",
        json={
            "sku": "SKU-999",
            "name": "Ghost",
            "unit_price": 1.0,
            "quantity": 1,
            "reorder_level": 0,
            "location_id": 9999,
        },
        headers=auth_header(manager_token),
    )
    assert res.status_code == 400


def test_create_and_read_product(client, manager_token):
    loc = _make_location(client, manager_token)

    created = client.post(
        "/products",
        json={
            "sku": "SKU-001",
            "name": "Blue widget",
            "unit_price": 4.50,
            "quantity": 10,
            "reorder_level": 3,
            "location_id": loc["id"],
        },
        headers=auth_header(manager_token),
    )
    assert created.status_code == 201
    product_id = created.json()["id"]

    fetched = client.get(
        f"/products/{product_id}", headers=auth_header(manager_token)
    )
    assert fetched.status_code == 200
    assert fetched.json()["quantity"] == 10


def test_create_product_rejects_negative_price(client, manager_token):
    loc = _make_location(client, manager_token)
    res = client.post(
        "/products",
        json={
            "sku": "SKU-NEG",
            "name": "Bad",
            "unit_price": -1,
            "quantity": 0,
            "reorder_level": 0,
            "location_id": loc["id"],
        },
        headers=auth_header(manager_token),
    )
    assert res.status_code == 422  # pydantic validation error


def test_update_product(client, manager_token):
    loc = _make_location(client, manager_token)
    created = client.post(
        "/products",
        json={
            "sku": "SKU-002",
            "name": "Old name",
            "unit_price": 2.0,
            "quantity": 5,
            "reorder_level": 1,
            "location_id": loc["id"],
        },
        headers=auth_header(manager_token),
    ).json()

    res = client.put(
        f"/products/{created['id']}",
        json={
            "sku": "SKU-002",
            "name": "New name",
            "unit_price": 3.5,
            "reorder_level": 2,
            "location_id": loc["id"],
        },
        headers=auth_header(manager_token),
    )
    assert res.status_code == 200
    assert res.json()["name"] == "New name"


def test_delete_product_blocked_when_movements_exist(client, manager_token):
    loc = _make_location(client, manager_token)
    product = client.post(
        "/products",
        json={
            "sku": "SKU-003",
            "name": "With movement",
            "unit_price": 1.0,
            "quantity": 0,
            "reorder_level": 0,
            "location_id": loc["id"],
        },
        headers=auth_header(manager_token),
    ).json()

    client.post(
        "/movements",
        json={
            "product_id": product["id"],
            "movement_type": "IN",
            "quantity": 2,
            "note": "test",
        },
        headers=auth_header(manager_token),
    )

    res = client.delete(
        f"/products/{product['id']}", headers=auth_header(manager_token)
    )
    assert res.status_code == 409


def _make_product(client, token, location_id, sku="SKU-M1", quantity=5):
    return client.post(
        "/products",
        json={
            "sku": sku,
            "name": "Movement test product",
            "unit_price": 1.0,
            "quantity": quantity,
            "reorder_level": 0,
            "location_id": location_id,
        },
        headers=auth_header(token),
    ).json()


def test_in_movement_increases_quantity(client, manager_token):
    loc = _make_location(client, manager_token)
    product = _make_product(client, manager_token, loc["id"], quantity=5)

    res = client.post(
        "/movements",
        json={
            "product_id": product["id"],
            "movement_type": "IN",
            "quantity": 3,
            "note": "restock",
        },
        headers=auth_header(manager_token),
    )
    assert res.status_code == 201

    updated = client.get(
        f"/products/{product['id']}", headers=auth_header(manager_token)
    ).json()
    assert updated["quantity"] == 8


def test_out_movement_blocks_overdraft(client, manager_token):
    loc = _make_location(client, manager_token)
    product = _make_product(client, manager_token, loc["id"], quantity=2)

    res = client.post(
        "/movements",
        json={
            "product_id": product["id"],
            "movement_type": "OUT",
            "quantity": 5,
            "note": "too much",
        },
        headers=auth_header(manager_token),
    )
    assert res.status_code == 409


def test_report_totals_match_products(client, manager_token):
    loc = _make_location(client, manager_token)
    _make_product(client, manager_token, loc["id"], sku="SKU-R1", quantity=4)
    _make_product(client, manager_token, loc["id"], sku="SKU-R2", quantity=6)

    res = client.get("/reports/summary", headers=auth_header(manager_token))
    assert res.status_code == 200
    body = res.json()
    assert body["total_units"] == 10
    assert body["total_products"] == 2