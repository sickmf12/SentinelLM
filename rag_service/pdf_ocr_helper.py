#!/usr/bin/env python3
"""
SentinelLM 2.0 - PyMuPDF (fitz) + Tesseract OCR Helper Script
Used when PyMuPDF and/or pytesseract are installed in the Python runtime to:
1. Extract native text per page
2. Render low-text/scanned PDF pages to PNG pixmaps
3. Run OCR on rendered page images
4. Report exact per-page status so incomplete/failed pages are never masked
"""

import sys
import json
import base64

def process_pdf_file(pdf_path: str):
    try:
        import fitz  # PyMuPDF
    except ImportError:
        return {
            "status": "pymupdf_unavailable",
            "message": "PyMuPDF (fitz) is not installed in this Python environment."
        }

    has_ocr = False
    try:
        import pytesseract
        from PIL import Image
        import io
        has_ocr = True
    except ImportError:
        has_ocr = False

    try:
        doc = fitz.open(pdf_path)
    except Exception as e:
        return {
            "status": "error",
            "message": f"Failed to open PDF: {str(e)}"
        }

    pages_output = []
    failed_pages = 0

    for page_index in range(len(doc)):
        page_num = page_index + 1
        try:
            page = doc.load_page(page_index)
            text = page.get_text("text").strip()
            ocr_used = False
            page_status = "extracted"
            rendered_thumb_b64 = None

            # Render page pixmap for inspection / OCR if text is sparse
            pix = page.get_pixmap(dpi=150)
            png_bytes = pix.tobytes("png")
            rendered_thumb_b64 = base64.b64encode(png_bytes[:4096]).decode("ascii")

            if len(text) < 15:
                if has_ocr:
                    img = Image.open(io.BytesIO(png_bytes))
                    ocr_text = pytesseract.image_to_string(img).strip()
                    if ocr_text:
                        text = ocr_text
                        ocr_used = True
                        page_status = "ocr_extracted"
                    else:
                        page_status = "empty_or_unreadable"
                        failed_pages += 1
                else:
                    page_status = "ocr_unavailable_scanned_page"
                    failed_pages += 1

            pages_output.append({
                "pageNumber": page_num,
                "text": text,
                "charCount": len(text),
                "ocrApplied": ocr_used,
                "status": page_status,
                "renderedPixmapPreview": rendered_thumb_b64 is not None
            })
        except Exception as page_err:
            failed_pages += 1
            pages_output.append({
                "pageNumber": page_num,
                "text": "",
                "charCount": 0,
                "ocrApplied": False,
                "status": f"failed: {str(page_err)}",
                "renderedPixmapPreview": False
            })

    total_pages = len(doc)
    doc.close()

    return {
        "status": "ok",
        "totalPages": total_pages,
        "pagesProcessed": total_pages - failed_pages,
        "failedPages": failed_pages,
        "isComplete": failed_pages == 0,
        "pages": pages_output
    }

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"status": "error", "message": "Missing PDF file path argument"}))
        sys.exit(1)
    result = process_pdf_file(sys.argv[1])
    print(json.dumps(result))
