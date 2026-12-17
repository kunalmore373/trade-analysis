const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"; //endpoint of Aiservice python
const INTERNAL_API_KEY = process.env.INTERNAL_API_KEY || "";

/**
 * Forwards an in-memory image buffer to FastAPI POST /extract-trades.
 */
// func responsible for taking image bytes and send to OCR and receive extracted Trade data in JSON
async function extractTradesFromImage({ buffer, filename, mimeType }) {
    //Package the raw bytes into the HTTP envelope that FastAPI expects (line 9->12)
    const formData = new FormData(); // creates an empty container to hold data
    const blob = new Blob([buffer], { type: mimeType || "image/jpeg" }); // multer return raw bytes of images which has to store in bob format with info to know what kind of data those bytes represent 
    formData.append("file", blob, filename || "notebook.jpg"); //store the blob in container under name file

    // sending the image data to AI service 
    const res = await fetch(`${AI_SERVICE_URL}/extract-trades`, {
        method: "POST",
        //send header for authorization
        headers: {
            "X-API-Key": INTERNAL_API_KEY,
        },
        body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(data.detail || `AI service failed (${res.status})`);
    }

    return data;
}

module.exports = { extractTradesFromImage };