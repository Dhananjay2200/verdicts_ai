"""Shared authenticated SMTP transport. Caller owns the connection."""
import smtplib
import ssl
import logging


def open_smtp(settings):
    host = settings.SMTP_HOST.strip()
    port = settings.SMTP_PORT
    user = settings.SMTP_USERNAME.strip()
    sender = settings.SMTP_FROM_EMAIL.strip() or user
    password = settings.SMTP_PASSWORD
    gmail = host.lower() == "smtp.gmail.com"
    if gmail:
        password = password.replace(" ", "")
    if not host or not sender or (user and not password) or (gmail and not user):
        raise ValueError("Missing SMTP settings.")
    stage = "connect"
    server = None
    try:
        context = ssl.create_default_context()
        if port == 465:
            server = smtplib.SMTP_SSL(host, port, timeout=15, context=context)
        else:
            server = smtplib.SMTP(host, port, timeout=15)
        if port != 465 and (settings.SMTP_USE_TLS or gmail or user):
            stage = "starttls"
            server.starttls(context=context)
        if user:
            stage = "authenticate"
            server.login(user, password)
        return server, sender
    except Exception as exc:
        if server is not None:
            server.close()
        logging.getLogger(__name__).error("SMTP failure stage=%s error=%s status=%s port=%s",
            stage, type(exc).__name__, getattr(exc, "smtp_code", None), port)
        raise


def deliver(settings, message):
    server, sender = open_smtp(settings)
    try:
        if "From" not in message:
            message["From"] = sender
        if server.send_message(message):
            raise smtplib.SMTPException("Recipient refused")
    finally:
        server.close()
