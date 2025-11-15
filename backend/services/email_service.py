"""
Email service for sending notifications via SMTP
"""
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
from datetime import datetime, timedelta
from backend.config import Config


class EmailService:
    # Gmail SMTP configuration
    SMTP_SERVER = "smtp.gmail.com"
    SMTP_PORT = 587
    SENDER_EMAIL = "ayanmekrani21@gmail.com"
    SENDER_PASSWORD = Config.EMAIL_PASSWORD if Config.EMAIL_PASSWORD else None
    
    @staticmethod
    def send_email(
        to_email: str,
        subject: str,
        body: str,
        html_body: Optional[str] = None
    ) -> bool:
        """Send an email via SMTP"""
        try:
            if not EmailService.SENDER_PASSWORD:
                print(f"⚠️ EMAIL_PASSWORD not configured. Would send email to {to_email}: {subject}")
                return False
            
            # Create message
            msg = MIMEMultipart('alternative')
            msg['From'] = EmailService.SENDER_EMAIL
            msg['To'] = to_email
            msg['Subject'] = subject
            
            # Add plain text and HTML versions
            text_part = MIMEText(body, 'plain')
            msg.attach(text_part)
            
            if html_body:
                html_part = MIMEText(html_body, 'html')
                msg.attach(html_part)
            
            # Send email
            with smtplib.SMTP(EmailService.SMTP_SERVER, EmailService.SMTP_PORT) as server:
                server.starttls()
                server.login(EmailService.SENDER_EMAIL, EmailService.SENDER_PASSWORD)
                server.send_message(msg)
            
            print(f"✅ Email sent to {to_email}: {subject}")
            return True
            
        except Exception as e:
            print(f"❌ Error sending email to {to_email}: {e}")
            return False
    
    @staticmethod
    def send_emergency_appointment_notification(
        patient_email: str,
        doctor_email: str,
        patient_name: str,
        doctor_name: str,
        appointment_time: datetime,
        reason: str,
        patient_id: int,
        patient_phone: str = "",
        patient_address: str = ""
    ) -> bool:
        """Send emergency appointment notification to patient and doctor"""
        # Format appointment time
        time_str = appointment_time.strftime("%B %d, %Y at %I:%M %p")
        
        # Patient email
        patient_subject = "Emergency Appointment Confirmed"
        patient_body = f"""
Dear {patient_name},

Your emergency appointment has been confirmed!

Doctor: {doctor_name}
Date & Time: {time_str}
Reason: {reason}

Please arrive on time for your appointment.

Best regards,
Healthcare Appointment System
        """
        patient_html = f"""
        <html>
        <body>
            <h2>Emergency Appointment Confirmed</h2>
            <p>Dear {patient_name},</p>
            <p>Your emergency appointment has been confirmed!</p>
            <ul>
                <li><strong>Doctor:</strong> {doctor_name}</li>
                <li><strong>Date & Time:</strong> {time_str}</li>
                <li><strong>Reason:</strong> {reason}</li>
            </ul>
            <p>Please arrive on time for your appointment.</p>
            <p>Best regards,<br>Healthcare Appointment System</p>
        </body>
        </html>
        """
        
        # Doctor email with patient contact details
        doctor_subject = f"URGENT: Emergency Appointment - Patient ID: {patient_id}"
        doctor_body = f"""
Dear Dr. {doctor_name},

🚨 URGENT: An emergency appointment has been scheduled!

PATIENT INFORMATION:
- Patient ID: {patient_id}
- Name: {patient_name}
- Email: {patient_email}
- Phone: {patient_phone if patient_phone else "Not provided"}
- Address: {patient_address if patient_address else "Not provided"}

APPOINTMENT DETAILS:
- Date & Time: {time_str}
- Reason: {reason}

⚠️ ACTION REQUIRED: Please contact the patient immediately if needed.
You can reach them at:
- Email: {patient_email}
- Phone: {patient_phone if patient_phone else "Not available"}

Please be prepared for this emergency case.

Best regards,
Healthcare Appointment System
        """
        doctor_html = f"""
        <html>
        <body style="font-family: Arial, sans-serif;">
            <h2 style="color: #dc2626;">🚨 URGENT: Emergency Appointment</h2>
            <p>Dear Dr. {doctor_name},</p>
            <p style="font-size: 16px; font-weight: bold; color: #dc2626;">An emergency appointment has been scheduled!</p>
            
            <div style="background-color: #fef2f2; padding: 15px; border-left: 4px solid #dc2626; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #991b1b;">PATIENT INFORMATION</h3>
                <ul style="list-style: none; padding: 0;">
                    <li><strong>Patient ID:</strong> {patient_id}</li>
                    <li><strong>Name:</strong> {patient_name}</li>
                    <li><strong>Email:</strong> <a href="mailto:{patient_email}">{patient_email}</a></li>
                    <li><strong>Phone:</strong> {patient_phone if patient_phone else "Not provided"}</li>
                    <li><strong>Address:</strong> {patient_address if patient_address else "Not provided"}</li>
                </ul>
            </div>
            
            <div style="background-color: #f0f9ff; padding: 15px; border-left: 4px solid #0284c7; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #075985;">APPOINTMENT DETAILS</h3>
                <ul style="list-style: none; padding: 0;">
                    <li><strong>Date & Time:</strong> {time_str}</li>
                    <li><strong>Reason:</strong> {reason}</li>
                </ul>
            </div>
            
            <div style="background-color: #fef3c7; padding: 15px; border-left: 4px solid #f59e0b; margin: 20px 0;">
                <p style="margin: 0; font-weight: bold;">⚠️ ACTION REQUIRED: Please contact the patient immediately if needed.</p>
                <p style="margin: 5px 0 0 0;">You can reach them at:</p>
                <ul style="margin: 5px 0;">
                    <li>Email: <a href="mailto:{patient_email}">{patient_email}</a></li>
                    <li>Phone: {patient_phone if patient_phone else "Not available"}</li>
                </ul>
            </div>
            
            <p>Please be prepared for this emergency case.</p>
            <p>Best regards,<br>Healthcare Appointment System</p>
        </body>
        </html>
        """
        
        # Send emails
        patient_sent = EmailService.send_email(patient_email, patient_subject, patient_body, patient_html)
        doctor_sent = EmailService.send_email(doctor_email, doctor_subject, doctor_body, doctor_html)
        
        return patient_sent and doctor_sent
    
    @staticmethod
    def send_appointment_reminder(
        patient_email: str,
        doctor_email: str,
        patient_name: str,
        doctor_name: str,
        appointment_time: datetime,
        reason: str
    ) -> bool:
        """Send appointment reminder (24 hours before)"""
        # Format appointment time
        time_str = appointment_time.strftime("%B %d, %Y at %I:%M %p")
        
        # Patient email
        patient_subject = "📅 Appointment Reminder - Tomorrow"
        patient_body = f"""
Dear {patient_name},

This is a reminder that you have an appointment tomorrow:

Doctor: {doctor_name}
Date & Time: {time_str}
Reason: {reason}

Please arrive 10 minutes early.

Best regards,
Healthcare Appointment System
        """
        patient_html = f"""
        <html>
        <body>
            <h2>📅 Appointment Reminder</h2>
            <p>Dear {patient_name},</p>
            <p>This is a reminder that you have an appointment <strong>tomorrow</strong>:</p>
            <ul>
                <li><strong>Doctor:</strong> {doctor_name}</li>
                <li><strong>Date & Time:</strong> {time_str}</li>
                <li><strong>Reason:</strong> {reason}</li>
            </ul>
            <p>Please arrive 10 minutes early.</p>
            <p>Best regards,<br>Healthcare Appointment System</p>
        </body>
        </html>
        """
        
        # Doctor email
        doctor_subject = f"📅 Appointment Reminder: {patient_name} - Tomorrow"
        doctor_body = f"""
Dear Dr. {doctor_name},

Reminder: You have an appointment tomorrow:

Patient: {patient_name}
Date & Time: {time_str}
Reason: {reason}

Best regards,
Healthcare Appointment System
        """
        doctor_html = f"""
        <html>
        <body>
            <h2>📅 Appointment Reminder</h2>
            <p>Dear Dr. {doctor_name},</p>
            <p>Reminder: You have an appointment <strong>tomorrow</strong>:</p>
            <ul>
                <li><strong>Patient:</strong> {patient_name}</li>
                <li><strong>Date & Time:</strong> {time_str}</li>
                <li><strong>Reason:</strong> {reason}</li>
            </ul>
            <p>Best regards,<br>Healthcare Appointment System</p>
        </body>
        </html>
        """
        
        # Send emails
        patient_sent = EmailService.send_email(patient_email, patient_subject, patient_body, patient_html)
        doctor_sent = EmailService.send_email(doctor_email, doctor_subject, doctor_body, doctor_html)
        
        return patient_sent and doctor_sent
    
    @staticmethod
    def send_appointment_confirmation(
        patient_email: str,
        doctor_email: str,
        patient_name: str,
        doctor_name: str,
        appointment_time: datetime,
        reason: str
    ) -> bool:
        """Send appointment confirmation email"""
        time_str = appointment_time.strftime("%B %d, %Y at %I:%M %p")
        
        patient_subject = "✅ Appointment Confirmed"
        patient_body = f"""
Dear {patient_name},

Your appointment has been confirmed!

Doctor: {doctor_name}
Date & Time: {time_str}
Reason: {reason}

We look forward to seeing you.

Best regards,
Healthcare Appointment System
        """
        
        doctor_subject = f"✅ New Appointment: {patient_name}"
        doctor_body = f"""
Dear Dr. {doctor_name},

A new appointment has been scheduled:

Patient: {patient_name}
Date & Time: {time_str}
Reason: {reason}

Best regards,
Healthcare Appointment System
        """
        
        patient_sent = EmailService.send_email(patient_email, patient_subject, patient_body)
        doctor_sent = EmailService.send_email(doctor_email, doctor_subject, doctor_body)
        
        return patient_sent and doctor_sent
    
    @staticmethod
    def send_doctor_approval_notification(
        doctor_email: str,
        doctor_name: str,
        is_approved: bool,
        rejection_reason: Optional[str] = None
    ) -> bool:
        """Send notification to doctor about approval/rejection status"""
        if is_approved:
            subject = "✅ Doctor Registration Approved"
            body = f"""
Dear Dr. {doctor_name},

Congratulations! Your doctor registration has been approved.

You can now:
- Access your doctor dashboard
- Create time slots for appointments
- Start accepting patient bookings

Your profile is now visible to patients searching for doctors.

Best regards,
Healthcare Appointment System
            """
            html_body = f"""
            <html>
            <body style="font-family: Arial, sans-serif;">
                <h2 style="color: #059669;">✅ Doctor Registration Approved</h2>
                <p>Dear Dr. {doctor_name},</p>
                <p>Congratulations! Your doctor registration has been approved.</p>
                <div style="background-color: #f0fdf4; padding: 15px; border-left: 4px solid #059669; margin: 20px 0;">
                    <p style="margin: 0; font-weight: bold;">You can now:</p>
                    <ul style="margin: 10px 0;">
                        <li>Access your doctor dashboard</li>
                        <li>Create time slots for appointments</li>
                        <li>Start accepting patient bookings</li>
                    </ul>
                </div>
                <p>Your profile is now visible to patients searching for doctors.</p>
                <p>Best regards,<br>Healthcare Appointment System</p>
            </body>
            </html>
            """
        else:
            subject = "❌ Doctor Registration Rejected"
            reason_text = rejection_reason if rejection_reason else "No specific reason provided"
            body = f"""
Dear Dr. {doctor_name},

We regret to inform you that your doctor registration has been rejected.

Reason: {reason_text}

If you believe this is an error or would like to reapply with updated information, please contact our support team.

Best regards,
Healthcare Appointment System
            """
            html_body = f"""
            <html>
            <body style="font-family: Arial, sans-serif;">
                <h2 style="color: #dc2626;">❌ Doctor Registration Rejected</h2>
                <p>Dear Dr. {doctor_name},</p>
                <p>We regret to inform you that your doctor registration has been rejected.</p>
                <div style="background-color: #fef2f2; padding: 15px; border-left: 4px solid #dc2626; margin: 20px 0;">
                    <p style="margin: 0; font-weight: bold;">Reason:</p>
                    <p style="margin: 10px 0;">{reason_text}</p>
                </div>
                <p>If you believe this is an error or would like to reapply with updated information, please contact our support team.</p>
                <p>Best regards,<br>Healthcare Appointment System</p>
            </body>
            </html>
            """
        
        return EmailService.send_email(doctor_email, subject, body, html_body)

