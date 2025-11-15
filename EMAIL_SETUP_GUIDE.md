# Gmail Email Sending Guide

## Overview
The system uses **Gmail SMTP** to send email notifications to users. All emails are sent through the Gmail account `ayanmekrani21@gmail.com` using Python's built-in `smtplib` library.

---

## How It Works

### 1. **Email Service Configuration** (`backend/services/email_service.py`)

```python
class EmailService:
    # Gmail SMTP Configuration
    SMTP_SERVER = "smtp.gmail.com"      # Gmail's SMTP server
    SMTP_PORT = 587                      # TLS port for Gmail
    SENDER_EMAIL = "ayanmekrani21@gmail.com"  # Sender email address
    SENDER_PASSWORD = Config.EMAIL_PASSWORD    # App password from .env
```

**Key Points:**
- Uses Gmail's SMTP server: `smtp.gmail.com`
- Port 587 (TLS/STARTTLS encryption)
- Sender email is hardcoded: `ayanmekrani21@gmail.com`
- Password comes from `.env` file: `EMAIL_PASSWORD`

---

### 2. **Email Sending Process**

The `send_email()` method follows these steps:

```python
def send_email(to_email, subject, body, html_body=None):
    1. Check if EMAIL_PASSWORD is configured
    2. Create MIMEMultipart message
    3. Set From, To, Subject headers
    4. Attach plain text version
    5. Attach HTML version (if provided)
    6. Connect to Gmail SMTP server
    7. Start TLS encryption
    8. Login with email and app password
    9. Send the email
    10. Return success/failure
```

**Step-by-Step Flow:**
```
Application → EmailService.send_email()
    ↓
Check EMAIL_PASSWORD exists
    ↓
Create email message (MIMEMultipart)
    ↓
Connect to smtp.gmail.com:587
    ↓
Start TLS encryption (server.starttls())
    ↓
Login: ayanmekrani21@gmail.com + app password
    ↓
Send email message
    ↓
Return True/False
```

---

### 3. **Configuration Setup** (`backend/config.py`)

```python
class Settings:
    EMAIL_HOST: str = "smtp.gmail.com"
    EMAIL_PORT: int = 587
    EMAIL_USERNAME: str | None = None
    EMAIL_PASSWORD: str | None = None  # ← This is loaded from .env
    EMAIL_USE_TLS: bool = True
```

**Environment Variable Required:**
- `.env` file must contain: `EMAIL_PASSWORD=your_gmail_app_password`

---

### 4. **Gmail App Password Setup**

To send emails via Gmail, you need an **App Password** (not your regular Gmail password):

#### Steps to Generate Gmail App Password:

1. **Enable 2-Step Verification** on your Gmail account:
   - Go to: https://myaccount.google.com/security
   - Enable "2-Step Verification"

2. **Generate App Password**:
   - Go to: https://myaccount.google.com/apppasswords
   - Select "Mail" and "Other (Custom name)"
   - Enter name: "Healthcare Appointment System"
   - Click "Generate"
   - Copy the 16-character password (no spaces)

3. **Add to `.env` file**:
   ```env
   EMAIL_PASSWORD=abcdefghijklmnop
   ```

**Important:** 
- Use the **App Password**, not your regular Gmail password
- The App Password is 16 characters (no spaces)
- Keep it secure and never commit it to Git

---

### 5. **Email Types Sent**

The system sends these types of emails:

#### A. **Doctor Approval/Rejection** (`send_doctor_approval_notification`)
- **When:** Admin approves or rejects doctor registration
- **To:** Doctor's email address
- **Content:** 
  - Approval: Congratulations + next steps
  - Rejection: Rejection reason + contact info

#### B. **Appointment Confirmation** (`send_new_appointment_confirmation`)
- **When:** Patient books a normal appointment
- **To:** Both patient and doctor
- **Content:** Appointment details (date, time, reason)

#### C. **Emergency Appointment** (`send_emergency_appointment_notification`)
- **When:** Patient books an emergency appointment
- **To:** Both patient and doctor
- **Content:** 
  - Patient: Confirmation
  - Doctor: Patient contact details + urgent notification

#### D. **Appointment Reminder** (`send_appointment_reminder`)
- **When:** 24 hours before appointment (background service)
- **To:** Both patient and doctor
- **Content:** Reminder about upcoming appointment

---

### 6. **Email Format**

Emails are sent in **both plain text and HTML** format:

```python
msg = MIMEMultipart('alternative')
msg.attach(MIMEText(body, 'plain'))      # Plain text version
msg.attach(MIMEText(html_body, 'html'))  # HTML version (styled)
```

**HTML Emails Include:**
- Styled headers and colors
- Formatted sections with borders
- Icons and emojis
- Professional layout

---

### 7. **Error Handling**

The email service is designed to **not break the application** if email fails:

```python
try:
    # Send email
    EmailService.send_doctor_approval_notification(...)
except Exception as email_error:
    print(f"⚠️ Failed to send email: {email_error}")
    # Don't fail the operation if email fails
```

**Behavior:**
- If email fails, the operation (approval, booking, etc.) still succeeds
- Error is logged to console
- User experience is not interrupted

---

### 8. **Testing Email Configuration**

To test if email is working:

1. **Check if password is set:**
   ```python
   # In backend/services/email_service.py
   if not EmailService.SENDER_PASSWORD:
       print("⚠️ EMAIL_PASSWORD not configured")
   ```

2. **Send a test email:**
   ```python
   from backend.services.email_service import EmailService
   
   EmailService.send_email(
       to_email="test@example.com",
       subject="Test Email",
       body="This is a test email"
   )
   ```

3. **Check console output:**
   - ✅ Success: `"✅ Email sent to test@example.com: Test Email"`
   - ❌ Error: `"❌ Error sending email to test@example.com: [error details]"`

---

### 9. **Security Considerations**

**Current Setup:**
- ✅ Uses TLS encryption (port 587)
- ✅ Uses App Password (not regular password)
- ✅ Password stored in `.env` (not in code)
- ⚠️ Sender email is hardcoded in code

**Recommendations:**
- Keep `.env` file secure (never commit to Git)
- Use environment variables for sender email too
- Consider using a dedicated email service (SendGrid, AWS SES) for production
- Monitor email sending limits (Gmail: 500 emails/day for free accounts)

---

### 10. **Gmail Sending Limits**

**Free Gmail Account:**
- **Daily limit:** 500 emails/day
- **Per recipient:** 100 emails/day
- **Rate limit:** ~100 emails/minute

**If you hit limits:**
- Emails will fail with SMTP error
- Consider upgrading to Google Workspace
- Or use a dedicated email service

---

### 11. **Where Emails Are Triggered**

| Action | File | Method |
|--------|------|--------|
| Doctor Approved | `backend/routers/admin.py` | `approve_doctor()` |
| Doctor Rejected | `backend/routers/admin.py` | `approve_doctor()` |
| Appointment Booked | `backend/routers/appointments.py` | `book_appointment()` |
| Emergency Booked | `backend/routers/appointments.py` | `book_emergency_appointment()` |
| 24hr Reminder | `backend/services/reminder_service.py` | `send_appointment_reminders()` |

---

### 12. **Troubleshooting**

**Problem: Emails not sending**

1. **Check `.env` file:**
   ```bash
   # Make sure EMAIL_PASSWORD is set
   EMAIL_PASSWORD=your_16_char_app_password
   ```

2. **Check console logs:**
   - Look for: `"⚠️ EMAIL_PASSWORD not configured"`
   - Or: `"❌ Error sending email..."`

3. **Common Issues:**
   - **"Authentication failed"**: Wrong app password
   - **"Connection refused"**: Gmail SMTP blocked (check firewall)
   - **"Too many emails"**: Hit Gmail daily limit
   - **"Less secure app"**: Need to enable 2FA and use App Password

4. **Test SMTP connection:**
   ```python
   import smtplib
   server = smtplib.SMTP('smtp.gmail.com', 587)
   server.starttls()
   server.login('ayanmekrani21@gmail.com', 'your_app_password')
   # If this works, SMTP is configured correctly
   ```

---

## Summary

**Email Flow:**
```
User Action → Backend Endpoint → EmailService Method → SMTP Connection → Gmail Server → User's Inbox
```

**Key Components:**
1. **EmailService** (`backend/services/email_service.py`) - Handles all email sending
2. **Config** (`backend/config.py`) - Loads EMAIL_PASSWORD from .env
3. **Gmail SMTP** - `smtp.gmail.com:587` with TLS encryption
4. **App Password** - Stored in `.env` file as `EMAIL_PASSWORD`

**Current Sender:** `ayanmekrani21@gmail.com`

**Email Types:**
- ✅ Doctor approval/rejection
- ✅ Appointment confirmations
- ✅ Emergency notifications
- ✅ 24-hour reminders

