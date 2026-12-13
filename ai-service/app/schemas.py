from typing import Literal, Optional
from pydantic import BaseModel

# format data and use to validate the extract ocr data whether it is present in exact rquired format or not  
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
    doubtful_fields: list[str] = []

#use to send back to express
class ExtractionResponse(BaseModel):
    rows: list[ExtractedTradeRow] #rows
    provider: str #use to keep log to know which ocr engine produced the result