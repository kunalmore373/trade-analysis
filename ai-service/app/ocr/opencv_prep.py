import cv2
import numpy as np

#image preprocessing

def _order_points(pts: np.ndarray) -> np.ndarray: #This is the function used to place all four corners in proper format 
    #Top-Left → Top-Right → Bottom-Right → Bottom-Left
    rect = np.zeros((4, 2), dtype="float32")
    s = pts.sum(axis=1)  #x+y
    rect[0] = pts[np.argmin(s)]      # top-left
    rect[2] = pts[np.argmax(s)]      # bottom-right
    diff = np.diff(pts, axis=1)  #
    rect[1] = pts[np.argmin(diff)]   # top-right
    rect[3] = pts[np.argmax(diff)]   # bottom-left
    return rect


def straighten_page(image_bytes: bytes) -> bytes:
    """Detects 4 dark square corner markers and straightens the page.
    Falls back to the original image if 4 markers are not found.
    """
    arr = np.frombuffer(image_bytes, np.uint8) # raw incoming file bytes -> 1D numpy arry of no (0-255)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR) # takes 1D array -> decodes as colored image (BGR)
    if img is None:
        return image_bytes #return if img is corrupt or not valid 

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) # convert to grey scale BGR2GRAY
    _, thresh = cv2.threshold(gray, 80, 255, cv2.THRESH_BINARY_INV) 
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    h, w = img.shape[:2]
    min_area = (h * w) * 0.0002
    max_area = (h * w) * 0.01

    centers = []
    for cnt in contours:
        area = cv2.contourArea(cnt)
        if min_area < area < max_area:
            peri = cv2.arcLength(cnt, True)
            approx = cv2.approxPolyDP(cnt, 0.04 * peri, True)
            if len(approx) == 4:
                x, y, bw, bh = cv2.boundingRect(approx)
                aspect = bw / float(bh) if bh else 0
                if 0.65 <= aspect <= 1.35:
                    centers.append([x + bw / 2.0, y + bh / 2.0])

    if len(centers) < 4:
        return image_bytes

    pts = np.array(centers, dtype="float32")
    rect = _order_points(pts)
    dst_w, dst_h = 1600, 1100
    dst = np.array([[0, 0], [dst_w - 1, 0], [dst_w - 1, dst_h - 1], [0, dst_h - 1]], dtype="float32")

    matrix = cv2.getPerspectiveTransform(rect, dst)
    warped = cv2.warpPerspective(img, matrix, (dst_w, dst_h))
    ok, encoded = cv2.imencode(".jpg", warped, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    return encoded.tobytes() if ok else image_bytes