import logging
import smtplib
import ssl
from datetime import timedelta, timezone
from email.message import EmailMessage

from sqlalchemy import select

from app.core.config import settings
from app.models import AttendanceSession, Employee, Notification

IST = timezone(timedelta(hours=5, minutes=30), "IST")


def send_email(to: str, subject: str, body: str):
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = settings.smtp_username, to, subject
    message.set_content(body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


def send_pending(db):
    if not (settings.smtp_username and settings.smtp_password):
        return
    rows = db.scalars(select(Notification).where(Notification.status == "PENDING")
                      .with_for_update(skip_locked=True).limit(10)).all()
    for note in rows:
        session = db.get(AttendanceSession, note.session_id)
        employee = db.get(Employee, session.employee_id)
        manager = db.get(Employee, employee.manager_id) if employee.manager_id else None
        if not manager or not manager.is_active:
            note.status = "NO_MANAGER"
            continue
        when = session.clock_out.astimezone(IST).strftime("%d %b %Y, %I:%M %p IST")
        try:
            send_email(manager.email, f"Automatic clock-out: {employee.full_name}",
                       f"Hello {manager.full_name},\n\n{employee.full_name} "
                       f"({employee.employee_code}) was automatically clocked out.\n"
                       f"Time: {when}\nReason: {session.reason}\n\nSmartHRMS")
            note.status = "SENT"
            logging.warning("Email sent to manager for session %s", session.id)
        except (smtplib.SMTPException, OSError):
            logging.exception("Email failed")
            note.attempts += 1
            if note.attempts >= 5:
                note.status = "FAILED"
    db.commit()
