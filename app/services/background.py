from __future__ import annotations

import threading
import time
from datetime import datetime
from typing import Any

from app.config import ADMIN_NICKNAME
from app.models import Session, Users
from app.services.emails import send_birthday_email

# батчева розсилка знижок

_pending_discounts: list[dict[str, Any]] = []
_pending_discounts_lock = threading.Lock()
_discount_sender_started = False

# перевірка днів народження
_birthday_checker_started = False
_last_birthday_check_date = None


# знижки таймінг
def _discount_email_worker() -> None:
    while True:
        time.sleep(30)  # 5
        with _pending_discounts_lock:
            if not _pending_discounts:
                continue
            batch = list(_pending_discounts)
            _pending_discounts.clear()

        with Session() as db:
            subscribers = (
                db.query(Users.email)
                .filter(
                    Users.newsletter_opt_in.is_(True),
                    Users.is_verified.is_(True),
                    Users.nickname != ADMIN_NICKNAME,
                )
                .all()
            )

        if not subscribers:
            continue

        for (email,) in subscribers:
            try:
                _send_batch_discount_email(email, batch)
            except Exception as e:
                print(f"[BATCH DISCOUNT EMAIL ERROR] {e}")


def _send_batch_discount_email(to_email: str, discounts: list[dict]) -> None:
    import smtplib
    from email.mime.multipart import MIMEMultipart
    from email.mime.text import MIMEText

    from app.services.emails import SMTP_HOST, SMTP_PASS, SMTP_PORT, SMTP_USER

    items_html = ""
    items_text = ""
    for d in discounts:
        items_html += (
            f"<tr>"
            f'<td style="padding:10px 14px;border-bottom:1px solid rgba(198,167,94,0.1);color:#e8e0d0;font-size:14px;">{d["name"]}</td>'
            f'<td style="padding:10px 14px;border-bottom:1px solid rgba(198,167,94,0.1);text-align:right;">'
            f'<span style="text-decoration:line-through;color:#5C5C55;font-size:0.85em;margin-right:8px;">{d["original_price"]:.0f} грн</span>'
            f'<strong style="color:#C6A75E;font-size:1.1em;">{d["new_price"]:.0f} грн</strong></td>'
            f'<td style="padding:10px 14px;border-bottom:1px solid rgba(198,167,94,0.1);text-align:center;">'
            f'<span style="background:rgba(192,57,43,0.15);color:#E74C3C;padding:3px 10px;border-radius:12px;font-weight:700;font-size:0.9em;">-{d["percent"]}%</span></td>'
            f"</tr>"
        )
        items_text += f"  • {d['name']}: {d['original_price']:.0f} → {d['new_price']:.0f} грн (-{d['percent']}%)\n"

    subject = f"СМАКОК — {'Нова знижка' if len(discounts) == 1 else f'{len(discounts)} нових знижок'}!"
    plain = f"Нові знижки в СМАКОК!\n\n{items_text}\nПоспішайте скористатися!"

    html_body = (
        '<div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;margin:0 auto;'
        'background:#080706;border-radius:20px;overflow:hidden;">'
        '<div style="background:linear-gradient(135deg,#3D1525 0%,#1A0A15 50%,#131010 100%);'
        'padding:36px 32px 28px;text-align:center;border-bottom:1px solid rgba(198,167,94,0.1);">'
        '<div style="font-size:32px;font-weight:800;color:#C6A75E;letter-spacing:4px;">СМАКОК</div>'
        '<div style="color:#5C5C55;font-size:11px;letter-spacing:3px;text-transform:uppercase;margin-top:6px;">Преміальний ресторанний досвід</div>'
        "</div>"
        '<div style="padding:32px;">'
        '<p style="font-size:18px;color:#E74C3C;font-weight:700;text-align:center;margin:0 0 20px;">🔥 '
        + ("Нова знижка!" if len(discounts) == 1 else f"{len(discounts)} нових знижок!")
        + "</p>"
        '<table style="width:100%;border-collapse:collapse;">'
        "<thead><tr>"
        '<th style="padding:10px 14px;text-align:left;color:#C6A75E;font-size:12px;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid rgba(198,167,94,0.2);">Страва</th>'
        '<th style="padding:10px 14px;text-align:right;color:#C6A75E;font-size:12px;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid rgba(198,167,94,0.2);">Ціна</th>'
        '<th style="padding:10px 14px;text-align:center;color:#C6A75E;font-size:12px;text-transform:uppercase;letter-spacing:1px;border-bottom:1px solid rgba(198,167,94,0.2);">Знижка</th>'
        "</tr></thead>"
        f"<tbody>{items_html}</tbody>"
        "</table>"
        '<p style="text-align:center;margin:24px 0 0;font-size:13px;color:#5C5C55;">Поспішайте скористатися пропозицією!</p>'
        "</div>"
        '<div style="padding:16px 32px;text-align:center;border-top:1px solid rgba(198,167,94,0.08);">'
        '<p style="font-size:11px;color:#3A3A35;margin:0;">© СМАКОК — Харків, Французький бульвар</p>'
        "</div></div>"
    )

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = SMTP_USER
    msg["To"] = to_email
    msg.attach(MIMEText(plain, "plain", "utf-8"))
    msg.attach(MIMEText(html_body, "html", "utf-8"))

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=15) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_USER, to_email, msg.as_string())


def _birthday_checker_worker() -> None:
    """Фоновий процес для перевірки днів народження та відправки привітального email."""
    global _last_birthday_check_date

    while True:
        today = datetime.now().date()

        # перевіряємо чи вже перевіряли сьогодні
        if _last_birthday_check_date != today:
            _last_birthday_check_date = today

            try:
                with Session() as db:
                    # знаходимо користувачів, у яких сьогодні день народження
                    users_with_birthday = (
                        db.query(Users)
                        .filter(
                            Users.date_of_birth.isnot(None),
                            Users.is_verified.is_(True),
                            Users.nickname != ADMIN_NICKNAME,
                        )
                        .all()
                    )

                    for user in users_with_birthday:
                        if user.date_of_birth.month == today.month and user.date_of_birth.day == today.day:
                            # відправляємо привітальний email (тільки якщо ще не відправляли сьогодні)
                            if not user.birthday_discount_active:
                                user.birthday_discount_active = (
                                    True  # використовуємо як прапорець "email відправлено сьогодні"
                                )

                                threading.Thread(
                                    target=send_birthday_email, args=(user.email, user.nickname), daemon=True
                                ).start()

                                print(f"[BIRTHDAY] Sent birthday email to {user.nickname} ({user.email})")

                    # скидаємо прапорець для користувачів, у яких день народження вже минув
                    users_to_reset = db.query(Users).filter(Users.birthday_discount_active.is_(True)).all()

                    for user in users_to_reset:
                        if user.date_of_birth and not (
                            user.date_of_birth.month == today.month and user.date_of_birth.day == today.day
                        ):
                            user.birthday_discount_active = False

                    db.commit()

            except Exception as e:
                print(f"[BIRTHDAY CHECKER ERROR] {e}")

        time.sleep(3600)  # перевірка кожну годину


def start_discount_sender() -> None:
    global _discount_sender_started
    if _discount_sender_started:
        return
    _discount_sender_started = True
    t = threading.Thread(target=_discount_email_worker, daemon=True)
    t.start()


def start_birthday_checker() -> None:
    """Запускає фоновий процес перевірки днів народження."""
    global _birthday_checker_started
    if _birthday_checker_started:
        return
    _birthday_checker_started = True
    t = threading.Thread(target=_birthday_checker_worker, daemon=True)
    t.start()
    print("[BIRTHDAY CHECKER] Started birthday checker thread")


def enqueue_discount(discount: dict[str, Any]) -> None:
    with _pending_discounts_lock:
        _pending_discounts.append(discount)
