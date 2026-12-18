import json
import os
import time
from google import genai
from google.genai import types
from google.genai.errors import APIError, ServerError
from app.ocr.base import OCRProvider
from app.schemas import ExtractedTradeRow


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
    """OCR provider using Gemini Vision with retry and fallback model support."""

    def __init__(self):
        self.client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
        self.model = "gemini-3.5-flash-lite"
        self.models_to_try = list(
            dict.fromkeys([
                self.model,
                "gemini-3.1-flash-lite",
                "gemini-3.5-flash",
            ])
        )

    def _generate_with_retry(
        self,
        model_name: str,
        contents: list,
        config: types.GenerateContentConfig,
    ):
        """Call generate_content, retrying once on transient Google ServerError (e.g. 503)."""
        for attempt in range(2):
            try:
                return self.client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
            except ServerError:
                if attempt == 1:
                    raise
                time.sleep(2)

    def extract_rows(self, image_bytes: bytes, mime_type: str) -> list[ExtractedTradeRow]:
        """Extract structured trade rows from a page image, falling back across models on APIError."""
        contents = [
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            EXTRACTION_PROMPT,
        ]
        config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=list[ExtractedTradeRow],
            temperature=0.1,
        )

        response = None
        last_err: APIError | None = None
        for model_name in self.models_to_try:
            try:
                response = self._generate_with_retry(model_name, contents, config)
                print(f"OCR succeeded with model: {model_name}")
                break
            except APIError as e:
                last_err = e
                print(f"Model {model_name} failed ({e.code}): trying next...")
                time.sleep(1)

        if response is None:
            raise last_err if last_err is not None else RuntimeError("All Gemini OCR models failed")

        raw_list = json.loads(response.text)
        return [ExtractedTradeRow(**item) for item in raw_list]
