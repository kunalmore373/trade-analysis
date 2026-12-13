from abc import ABC, abstractmethod
from app.schemas import ExtractedTradeRow


class OCRProvider(ABC):
    @abstractmethod
    def extract_rows(self, image_bytes: bytes, mime_type: str) -> list[ExtractedTradeRow]:
        """Extract structured trade rows from a straightened page image."""
        pass