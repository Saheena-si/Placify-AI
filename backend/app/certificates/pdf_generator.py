from datetime import datetime
from io import BytesIO

import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


def generate_certificate_pdf(
    *,
    student_name: str,
    course_title: str,
    completion_date: datetime,
    certificate_code: str,
    verification_url: str,
) -> bytes:
    """Render an A4 landscape Placify AI PDF certificate with embedded QR verification code."""
    buffer = BytesIO()
    page_width, page_height = landscape(A4)
    pdf = canvas.Canvas(buffer, pagesize=landscape(A4))
    pdf.setTitle(f"Placify AI Certificate - {certificate_code}")

    navy = colors.HexColor("#0B193D")
    royal = colors.HexColor("#1D4ED8")
    gold = colors.HexColor("#C9A227")
    slate = colors.HexColor("#475569")

    # White background & double decorative border
    pdf.setFillColor(colors.white)
    pdf.rect(0, 0, page_width, page_height, fill=1, stroke=0)

    pdf.setStrokeColor(navy)
    pdf.setLineWidth(4)
    pdf.rect(14 * mm, 14 * mm, page_width - 28 * mm, page_height - 28 * mm, fill=0, stroke=1)

    pdf.setStrokeColor(gold)
    pdf.setLineWidth(1.5)
    pdf.rect(18 * mm, 18 * mm, page_width - 36 * mm, page_height - 36 * mm, fill=0, stroke=1)

    # Top brand header
    pdf.setFillColor(navy)
    pdf.setFont("Helvetica-Bold", 18)
    pdf.drawCentredString(page_width / 2, page_height - 36 * mm, "PLACIFY AI")

    pdf.setFillColor(royal)
    pdf.setFont("Helvetica", 10)
    pdf.drawCentredString(
        page_width / 2, page_height - 42 * mm, "Learn. Build. Practice. Get Placed."
    )

    # Title
    pdf.setFillColor(navy)
    pdf.setFont("Helvetica-Bold", 30)
    pdf.drawCentredString(page_width / 2, page_height - 64 * mm, "CERTIFICATE OF COMPLETION")

    pdf.setStrokeColor(gold)
    pdf.setLineWidth(1.2)
    pdf.line(page_width / 2 - 70 * mm, page_height - 69 * mm, page_width / 2 + 70 * mm, page_height - 69 * mm)

    # Recipient
    pdf.setFillColor(slate)
    pdf.setFont("Helvetica", 13)
    pdf.drawCentredString(page_width / 2, page_height - 84 * mm, "This is to certify that")

    pdf.setFillColor(navy)
    pdf.setFont("Helvetica-Bold", 26)
    pdf.drawCentredString(page_width / 2, page_height - 99 * mm, student_name)

    pdf.setFillColor(slate)
    pdf.setFont("Helvetica", 13)
    pdf.drawCentredString(
        page_width / 2,
        page_height - 113 * mm,
        "has successfully satisfied all required lessons, assignments, and assessments for",
    )

    pdf.setFillColor(royal)
    pdf.setFont("Helvetica-Bold", 20)
    pdf.drawCentredString(page_width / 2, page_height - 127 * mm, course_title)

    # Metadata & Signature
    formatted_date = completion_date.strftime("%B %d, %Y")
    pdf.setFillColor(slate)
    pdf.setFont("Helvetica", 11)
    pdf.drawString(30 * mm, 46 * mm, f"Completion Date: {formatted_date}")
    pdf.drawString(30 * mm, 39 * mm, f"Certificate ID: {certificate_code}")
    pdf.drawString(30 * mm, 32 * mm, "Issuing Organization: Placify AI (Platform-Issued Credential)")

    pdf.setStrokeColor(navy)
    pdf.setLineWidth(1)
    pdf.line(30 * mm, 58 * mm, 92 * mm, 58 * mm)
    pdf.setFillColor(navy)
    pdf.setFont("Helvetica-Bold", 10)
    pdf.drawString(30 * mm, 53 * mm, "Placify AI Academic Verification")

    # QR Code on bottom-right
    qr = qrcode.QRCode(box_size=6, border=1)
    qr.add_data(verification_url)
    qr.make(fit=True)
    qr_img = qr.make_image(fill_color="#0B193D", back_color="white").convert("RGB")
    qr_buf = BytesIO()
    qr_img.save(qr_buf, format="PNG")
    qr_buf.seek(0)

    qr_size = 32 * mm
    qr_x = page_width - 30 * mm - qr_size
    qr_y = 32 * mm
    pdf.drawImage(ImageReader(qr_buf), qr_x, qr_y, width=qr_size, height=qr_size)

    pdf.setFillColor(slate)
    pdf.setFont("Helvetica", 8)
    pdf.drawRightString(page_width - 30 * mm, 26 * mm, f"Verify: {verification_url}")

    pdf.showPage()
    pdf.save()
    return buffer.getvalue()
