
from tests.conftest import auth_header


def test_full_stock_flow_end_to_end(client):
    reg = client.post(
        "/auth/register",
        json={"username": "integration_manager", "password": "secret123"},
    )
    assert reg.status_code == 201
    assert reg.json()["role"] == "manager"

    login = client.post(
        "/auth/login",
        json={"username": "integration_manager", "password": "secret123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    headers = auth_header(token)

    location = client.post(
        "/locations",
        json={"code": "INT1", "description": "Integration test aisle"},
        headers=headers,
    )
    assert location.status_code == 201
    location_id = location.json()["id"]

    product = client.post(
        "/products",
        json={
            "sku": "INT-SKU-001",
            "name": "Integration widget",
            "unit_price": 2.50,
            "quantity": 5,
            "reorder_level": 1,
            "location_id": location_id,
        },
        headers=headers,
    )
    assert product.status_code == 201
    product_id = product.json()["id"]
    assert product.json()["quantity"] == 5

    out = client.post(
        "/movements",
        json={
            "product_id": product_id,
            "movement_type": "OUT",
            "quantity": 3,
            "note": "sold to customer",
        },
        headers=headers,
    )
    assert out.status_code == 201

  
    refreshed = client.get(f"/products/{product_id}", headers=headers)
    assert refreshed.status_code == 200
    assert refreshed.json()["quantity"] == 2

    too_much = client.post(
        "/movements",
        json={
            "product_id": product_id,
            "movement_type": "OUT",
            "quantity": 10,
            "note": "should fail",
        },
        headers=headers,
    )
    assert too_much.status_code == 409

    movements = client.get(
        f"/movements?product_id={product_id}", headers=headers
    )
    assert movements.status_code == 200
    types = [m["movement_type"] for m in movements.json()]
    assert types.count("IN") == 1
    assert types.count("OUT") == 1