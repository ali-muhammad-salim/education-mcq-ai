import sys
import types
from contextlib import contextmanager
from types import SimpleNamespace
from unittest.mock import MagicMock

if "prisma" not in sys.modules:
    _prisma_mod = types.ModuleType("prisma")
    _prisma_mod.Prisma = MagicMock
    _prisma_mod.Json = dict
    sys.modules["prisma"] = _prisma_mod

from fastapi.testclient import TestClient

from services.api import main as api_main


class _Record(SimpleNamespace):
    def model_dump(self, mode="json"):
        return {k: v for k, v in self.__dict__.items() if not k.startswith("_")}


def _build_mock_prisma():
    mock_prisma = MagicMock()
    mock_prisma.is_connected.return_value = True
    mock_prisma.durablejob.find_many.return_value = [_Record(id="job-1", kind="INGESTION", status="QUEUED")]
    mock_prisma.question.find_many.return_value = [_Record(id="q-1", stemText="Sample question")]

    doubt_record = _Record(id="mcq-1", status="PENDING", data={"question": {"stem": "2+2?"}})
    mock_prisma.aidoubtrecord.find_unique.return_value = doubt_record
    mock_prisma.aidoubtrecord.update.return_value = _Record(id="mcq-1", status="APPROVED", data=doubt_record.data)
    mock_prisma.aidoubtrecord.find_many.return_value = [doubt_record]

    @contextmanager
    def _tx():
        yield mock_prisma

    mock_prisma.tx = _tx
    return mock_prisma


def _authed_client(monkeypatch):
    token = "test-internal-service-token-at-least-32-chars"
    monkeypatch.setenv("INTERNAL_API_TOKEN", token)
    mock_prisma = _build_mock_prisma()
    monkeypatch.setattr(api_main, "prisma", mock_prisma)
    monkeypatch.setattr(api_main, "connect_db", lambda: None)
    monkeypatch.setattr(api_main, "disconnect_db", lambda: None)
    for mod_name in ("upload", "mcq", "review", "training"):
        mod = getattr(api_main, mod_name, None)
        if mod is not None and hasattr(mod, "prisma"):
            monkeypatch.setattr(mod, "prisma", mock_prisma)
    return TestClient(api_main.app), {"Authorization": f"Bearer {token}"}


def test_health_check(monkeypatch):
    client, _ = _authed_client(monkeypatch)
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "admin-dashboard-api"}


def test_internal_auth_required(monkeypatch):
    client, _ = _authed_client(monkeypatch)
    response = client.get("/api/documents/")
    assert response.status_code == 401


def test_get_documents(monkeypatch):
    client, headers = _authed_client(monkeypatch)
    response = client.get("/api/documents/", headers=headers)
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_get_mcqs(monkeypatch):
    client, headers = _authed_client(monkeypatch)
    response = client.get("/api/mcqs/", headers=headers)
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_review_reject_without_reason(monkeypatch):
    client, headers = _authed_client(monkeypatch)
    response = client.post("/api/review/mcq-1", json={"action": "REJECT", "reason": ""}, headers=headers)
    assert response.status_code == 400


def test_review_approve(monkeypatch):
    client, headers = _authed_client(monkeypatch)
    response = client.post("/api/review/mcq-1", json={"action": "APPROVE"}, headers=headers)
    assert response.status_code == 200
    assert response.json()["status"] == "APPROVED"


def test_get_training_data(monkeypatch):
    client, headers = _authed_client(monkeypatch)
    response = client.get("/api/training/approved-data", headers=headers)
    assert response.status_code == 200
    assert len(response.json()) == 1


def test_start_training_not_configured(monkeypatch):
    client, headers = _authed_client(monkeypatch)
    response = client.post("/api/training/start", json={"baseModel": "Qwen3-7B"}, headers=headers)
    assert response.status_code == 501

