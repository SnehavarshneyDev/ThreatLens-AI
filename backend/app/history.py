from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.auth import get_current_user
from app.database import scan_history_collection


router = APIRouter(prefix="/api/history", tags=["Scan History"])

AnalyzerType = Literal[
    "URL Scanner",
    "Link Analyzer",
    "Website Analyzer",
    "Email Analyzer",
    "Scam Detector",
]


class HistoryItem(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
    analyzer_type: AnalyzerType = "URL Scanner"
    verdict: str
    risk_score: int = Field(ge=0, le=100)
    risk_level: Literal["Low Risk", "Medium Risk", "High Risk"]


@router.post("/add")
def add_history(item: HistoryItem, user: dict = Depends(get_current_user)):
    record = {
        "url": item.url,
        "analyzer_type": item.analyzer_type,
        "verdict": item.verdict,
        "risk_score": item.risk_score,
        "risk_level": item.risk_level,
        "user_id": str(user["_id"]),
        "scanned_at": datetime.now(timezone.utc).isoformat(),
    }

    result = scan_history_collection.insert_one(record)
    response_record = {
        key: value for key, value in record.items() if key != "user_id"
    }
    response_record["id"] = str(result.inserted_id)

    return {
        "message": "Scan added to history",
        "record": response_record,
    }


def get_history_summary(user_id: str):
    match_user = {"$match": {"user_id": user_id}}
    summary = next(
        iter(
            scan_history_collection.aggregate(
                [
                    match_user,
                    {
                        "$group": {
                            "_id": None,
                            "total": {"$sum": 1},
                            "low_risk": {
                                "$sum": {
                                    "$cond": [
                                        {"$eq": ["$risk_level", "Low Risk"]},
                                        1,
                                        0,
                                    ]
                                }
                            },
                            "medium_risk": {
                                "$sum": {
                                    "$cond": [
                                        {"$eq": ["$risk_level", "Medium Risk"]},
                                        1,
                                        0,
                                    ]
                                }
                            },
                            "high_risk": {
                                "$sum": {
                                    "$cond": [
                                        {"$eq": ["$risk_level", "High Risk"]},
                                        1,
                                        0,
                                    ]
                                }
                            },
                            "average_risk_score": {"$avg": "$risk_score"},
                        }
                    }
                ]
            )
        ),
        None,
    )
    analyzer_counts = {
        document["_id"]: document["count"]
        for document in scan_history_collection.aggregate(
            [
                match_user,
                {
                    "$group": {
                        "_id": {
                            "$ifNull": ["$analyzer_type", "URL Scanner"]
                        },
                        "count": {"$sum": 1},
                    }
                }
            ]
        )
    }

    return {
        "total": summary["total"] if summary else 0,
        "low_risk": summary["low_risk"] if summary else 0,
        "medium_risk": summary["medium_risk"] if summary else 0,
        "high_risk": summary["high_risk"] if summary else 0,
        "average_risk_score": (
            round(summary["average_risk_score"], 1)
            if summary and summary["average_risk_score"] is not None
            else None
        ),
        "by_analyzer": analyzer_counts,
    }


@router.get("/")
def get_history(user: dict = Depends(get_current_user)):
    user_id = str(user["_id"])
    documents = list(
        scan_history_collection.find({"user_id": user_id})
        .sort("scanned_at", -1)
        .limit(100)
    )

    history = []

    for document in documents:
        history.append({
            "id": str(document["_id"]),
            "url": document["url"],
            "analyzer_type": document.get("analyzer_type", "URL Scanner"),
            "verdict": document["verdict"],
            "risk_score": document["risk_score"],
            "risk_level": document["risk_level"],
            "scanned_at": document["scanned_at"],
        })

    summary = get_history_summary(user_id)
    return {
        "total": summary["total"],
        "summary": summary,
        "history": history,
    }