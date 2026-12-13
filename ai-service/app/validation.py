import json
from datetime import datetime
from pathlib import Path
from app.schemas import ExtractedTradeRow

#used to store or highlight doubtfull extracted content like INFY -> 1NFY so catches this mistake and add 
#them into doubtful_fields 


# Resolve repo root -> shared/ folder
SHARED_DIR = Path(__file__).resolve().parents[2] / "shared" #use to read shared folder

with open(SHARED_DIR / "nse_symbols.json", "r", encoding="utf-8") as f:
    VALID_SYMBOLS = set(s.upper().replace(" ", "") for s in json.load(f)) # use to remove space HDFC BANK -> HDFCBANK

VALID_SETUPS = {"BO", "PB", "REV", "GAP", "VWAP"}
VALID_EMOTIONS = {"CALM", "FOMO", "FEAR", "GREED", "REVENGE"}


#use to validate the extracted date and time 
# if parse in exact DD/MM HH:MM or DD/MM/YYY HH:MM format then return else return null
def _parse_dt(val: str | None) -> datetime | None:
    if not val:
        return None
    for fmt in ("%d/%m %H:%M", "%d/%m/%Y %H:%M"):
        try:
            return datetime.strptime(val.strip(), fmt)
        except ValueError:
            continue
    return None


def validate_row(row: ExtractedTradeRow) -> ExtractedTradeRow:
    doubtful = set(row.unclear_fields)

    # 1. Normalize & check NSE symbol (e.g. "HDFC BANK" -> "HDFCBANK")
    if row.symbol:
        clean_sym = row.symbol.strip().upper().replace(" ", "")# Remove space 
        row.symbol = clean_sym
        if clean_sym not in VALID_SYMBOLS: # if symbol after removing space is not present in the VALID_SYMBOLS 
            doubtful.add("symbol") #then store to doubtful fields
    else:
        doubtful.add("symbol")

    # 2. Check required enums
    # check B/S && I/S && Y/N
    if row.side not in ("B", "S"):
        doubtful.add("side")
    if row.trade_type not in ("I", "S"):
        doubtful.add("trade_type")
    if row.followed_plan not in ("Y", "N"):
        doubtful.add("followed_plan")

    # 3. Check setup & emotion codes
    if not row.setup_code or row.setup_code.strip().upper() not in VALID_SETUPS: # remove space in setup code and check with VALID_SETUP
        doubtful.add("setup_code")
    else:
        row.setup_code = row.setup_code.strip().upper()

    if not row.emotion_code or row.emotion_code.strip().upper() not in VALID_EMOTIONS : # remove space in emotion code and check with VALID_EMOTIONS:
        doubtful.add("emotion_code")
    else:
        row.emotion_code = row.emotion_code.strip().upper()

    # 4. Check dates & exit >= entry
    entry_dt = _parse_dt(row.entry_time)
    exit_dt = _parse_dt(row.exit_time)
    if entry_dt is None:
        doubtful.add("entry_time")
    if exit_dt is None:
        doubtful.add("exit_time")
    if entry_dt and exit_dt and exit_dt < entry_dt:
        doubtful.add("exit_time")

    # 5. Check numeric fields & Stop-Loss sanity
    if not row.quantity or row.quantity <= 0:
        doubtful.add("quantity")
    if not row.entry_price or row.entry_price <= 0:
        doubtful.add("entry_price")
    if not row.exit_price or row.exit_price <= 0:
        doubtful.add("exit_price")

    if row.stop_loss is not None and row.entry_price:
        if row.side == "B" and row.stop_loss >= row.entry_price:
            doubtful.add("stop_loss")
        elif row.side == "S" and row.stop_loss <= row.entry_price:
            doubtful.add("stop_loss")

    row.doubtful_fields = sorted(doubtful)
    return row