import os
from dotenv import load_dotenv
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from app.ocr.gemini_vision import GeminiVisionProvider
from app.ocr.opencv_prep import straighten_page
from app.schemas import ExtractionResponse
from app.validation import validate_row 

load_dotenv()

app = FastAPI(title="Trading Journal AI Service")
ocr_provider = GeminiVisionProvider()
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

# act as middleware for authorization
def verify_key(x_api_key: str | None):
    if not INTERNAL_API_KEY or x_api_key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


#get endpoint for health check to check connection with frontend 
@app.get("/health")
def health():
    return {"status": "ok"}


#main endpoint responsible to undergo OCR pipeline and return JSON data 
@app.post("/extract-trades", response_model=ExtractionResponse)
async def extract_trades(
    file: UploadFile = File(...),#use to upload a file same as multer in express
    x_api_key: str | None = Header(default=None),
):
    verify_key(x_api_key)
    raw_bytes = await file.read() #reads the photo into memory without saving sensitive images to disk
    clean_bytes = straighten_page(raw_bytes) #runs your OpenCV 4-corner alignment first
    rows = ocr_provider.extract_rows(clean_bytes, file.content_type or "image/jpeg") #calls GeminiVisionProvider on the straightened image
    validated_rows = [validate_row(r) for r in rows ] # validate the each row before returning 
    return ExtractionResponse(rows=validated_rows, provider="gemini") # validate the dat with pydantic schema and then return as json 