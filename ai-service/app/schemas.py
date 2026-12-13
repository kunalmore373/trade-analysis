from typing import Literal, Optional
from pydantic import BaseModel


class ExtractedTradeRow(BaseModel):
    entry_time: Optional[str] = None
    symbol: Optional[str] = None
    side: Optional[Literal["B", "S"]] = None
    trade_type: Optional[Literal["I", "S"]] = None
    quantity: Optional[int] = None
    entry_price: Optional[float] = None
    stop_loss: Optional[float] = None
    target: Optional[float] = None
    exit_time: Optional[str] = None
    exit_price: Optional[float] = None
    setup_code: Optional[str] = None
    emotion_code: Optional[str] = None
    followed_plan: Optional[Literal["Y", "N"]] = None
    note: Optional[str] = None
    unclear_fields: list[str] = []


class ExtractionResponse(BaseModel):
    rows: list[ExtractedTradeRow]
    provider: str