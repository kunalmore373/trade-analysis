import json
import os
import time
from google import genai
from google.genai import types
from app.ocr.base import OCRProvider
from app.schemas import ExtractedTradeRow
from google.genai.errors import ServerError


EXTRACTION_PROMPT = """
Read this handwritten Indian stock trading journal table.
Each row is one trade with these 14 columns in order:
entry_time (DD/MM HH:MM), symbol (NSE ticker in uppercase), side (B or S),
trade_type (I for intraday, S for swing), quantity (int), entry_price (float),
stop_loss (float or null), target (float or null), exit_time (DD/MM HH:MM),
exit_price (float), setup_code, emotion_code, followed_plan (Y or N), note.

Rules:
- Return ONLY rows that have handwritten entries. Skip blank rows.
- If a cell is blank, set it to null.
- If a cell is unreadable or ambiguous, set it to null and add its field name to unclear_fields.
- Never guess or invent numbers.
"""


class GeminiVisionProvider(OCRProvider):
    def __init__(self):
        self.client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
        self.model = "gemini-3.5-flash-lite"

    def extract_rows(self, image_bytes: bytes, mime_type: str) -> list[ExtractedTradeRow]:
        
        #error handlinf when gemini server is down 
        # so perform two tries
        for attempt in range(2):
            try:
                # function requesting for answer to model with image + prompt 
                response = self.client.models.generate_content(
                    model=self.model,
                    contents=[
                        #packages raw image byte with prompt
                        types.Part.from_bytes(data=image_bytes, mime_type=mime_type), 
                        EXTRACTION_PROMPT,
                    ],
                    config=types.GenerateContentConfig(
                        #forces gemini to return answer as per pydantic schemas defined 
                        response_mime_type="application/json",
                        response_schema=list[ExtractedTradeRow],
                        temperature=0.1,
                    ),
                )
                break
            except ServerError: #only catches temporary google server error like 503
                if attempt == 1 :
                    raise
                time.sleep(2)# wait for 2 sec before attempting second attemp
        
        raw_list = json.loads(response.text)
        return [ExtractedTradeRow(**item) for item in raw_list] # check each row with pydantic schema before returning 