const escapeHtml = (str = '') => {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Shared HTML email layout wrapper using club branding from getClub().
 */
export const wrapEmailHtml = ({ club, title, bodyHtml }) => {
  const clubName = escapeHtml(club?.clubName || 'Club Management');
  const logoUrl = club?.logoUrl && /^https:\/\//i.test(club.logoUrl) ? escapeHtml(club.logoUrl) : '';
  const contactEmail = club?.email ? escapeHtml(club.email) : '';
  const address = club?.address ? escapeHtml(club.address) : '';

  const logoBlock = logoUrl
    ? `<img src="${logoUrl}" alt="${clubName}" style="max-height:44px;max-width:160px;object-fit:contain;margin-bottom:8px;" />`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;border-bottom:1px solid #e2e8f0;background-color:#ffffff;">
        ${logoBlock}
        <div style="font-size:16px;font-weight:700;color:#0f172a;">${clubName}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.6;color:#334155;">
        ${bodyHtml}
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;border-top:1px solid #e2e8f0;background-color:#f8fafc;font-size:12px;color:#64748b;line-height:1.5;">
        <div>Sent by ${clubName}</div>
        ${address ? `<div>${address}</div>` : ''}
        ${contactEmail ? `<div>Contact: ${contactEmail}</div>` : ''}
      </td>
    </tr>
  </table>
</body>
</html>`;
};

export const buildPasswordResetEmail = ({ club, resetLink, expiresMinutes = 30 }) => {
  const clubName = club?.clubName || 'Club Management';
  const safeUrl = escapeHtml(resetLink);

  const subject = `Reset your ${clubName} password`;
  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">Password Reset Request</h1>
    <p style="margin:0 0 16px;">We received a request to reset the password for your ${escapeHtml(clubName)} admin account.</p>
    <p style="margin:0 0 20px;">
      <a href="${safeUrl}" style="display:inline-block;padding:10px 20px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:14px;">
        Reset Password
      </a>
    </p>
    <p style="margin:0 0 12px;font-size:13px;color:#475569;">
      This link will expire in ${expiresMinutes} minutes and can only be used once. If you did not request a password reset, you can safely ignore this email.
    </p>
    <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">
      If the button above does not work, copy and paste this URL into your browser:<br />
      ${safeUrl}
    </p>
  `;

  const html = wrapEmailHtml({ club, title: subject, bodyHtml });
  const text = [
    `${clubName} - Password Reset Request`,
    '',
    `We received a request to reset the password for your ${clubName} admin account.`,
    '',
    `Open the following link to set a new password (expires in ${expiresMinutes} minutes):`,
    resetLink,
    '',
    'If you did not request a password reset, you can safely ignore this email.'
  ].join('\n');

  return { subject, html, text };
};

export const buildTestEmail = ({ club }) => {
  const clubName = club?.clubName || 'Club Management';
  const subject = `${clubName} — SMTP Configuration Test`;
  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">Email Delivery Test</h1>
    <p style="margin:0 0 12px;">Your ${escapeHtml(clubName)} email transport is configured and working properly.</p>
    <p style="margin:0;font-size:13px;color:#475569;">This test message was triggered by a Super Admin from Settings.</p>
  `;

  const html = wrapEmailHtml({ club, title: subject, bodyHtml });
  const text = [
    `${clubName} - Email Delivery Test`,
    '',
    `Your ${clubName} email transport is configured and working properly.`,
    'This test message was triggered by a Super Admin from Settings.'
  ].join('\n');

  return { subject, html, text };
};

const formatInrFromPaise = (paise = 0) => {
  const rupees = Number(paise || 0) / 100;
  const formatted = rupees.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2
  });
  return `₹ ${formatted}`;
};

const formatIstDate = (dateInput) => {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

const formatIstDateTime = (dateInput) => {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const buildReceiptEmail = ({ club, receipt }) => {
  const clubName = club?.clubName || 'Club Management';
  const amountFormatted = formatInrFromPaise(receipt.amount);
  const balanceFormatted = formatInrFromPaise(receipt.balanceAfter ?? receipt.balance ?? 0);
  const dateFormatted = formatIstDate(receipt.paymentDate);
  const reference = receipt.reference || '—';
  const subject = `${clubName} — Payment Receipt ${receipt.receiptNumber}`;

  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">Payment Receipt</h1>
    <p style="margin:0 0 16px;">Dear ${escapeHtml(receipt.memberName)},</p>
    <p style="margin:0 0 16px;">Thank you for your payment to ${escapeHtml(clubName)}. Here are your receipt details:</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Receipt Number</td>
        <td style="font-weight:600;text-align:right;font-family:monospace;">${escapeHtml(receipt.receiptNumber)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Payment Date</td>
        <td style="text-align:right;">${escapeHtml(dateFormatted)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Plan</td>
        <td style="text-align:right;">${escapeHtml(receipt.planTitle)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Payment Mode</td>
        <td style="text-align:right;">${escapeHtml(receipt.paymentMode)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Reference</td>
        <td style="text-align:right;">${escapeHtml(reference)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;background-color:#f8fafc;">
        <td style="font-weight:600;color:#0f172a;">Amount Paid</td>
        <td style="font-weight:700;text-align:right;color:#0f172a;">${escapeHtml(amountFormatted)}</td>
      </tr>
      <tr>
        <td style="color:#64748b;">Balance Remaining</td>
        <td style="font-weight:600;text-align:right;">${escapeHtml(balanceFormatted)}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:12px;color:#64748b;">If you have any questions regarding this receipt, please contact ${escapeHtml(club?.email || clubName)}.</p>
  `;

  const html = wrapEmailHtml({ club, title: subject, bodyHtml });
  const text = [
    `${clubName} - Payment Receipt`,
    '',
    `Dear ${receipt.memberName},`,
    `Thank you for your payment to ${clubName}.`,
    '',
    `Receipt Number: ${receipt.receiptNumber}`,
    `Payment Date: ${dateFormatted}`,
    `Plan: ${receipt.planTitle}`,
    `Amount Paid: ${amountFormatted}`,
    `Payment Mode: ${receipt.paymentMode}`,
    `Reference: ${reference}`,
    `Balance Remaining: ${balanceFormatted}`,
    '',
    `For assistance, contact ${club?.email || clubName}${club?.phone ? ` (${club.phone})` : ''}.`
  ].join('\n');

  return { subject, html, text };
};

export const buildPaymentReversalEmail = ({ club, reversal }) => {
  const clubName = club?.clubName || 'Club Management';
  const amountFormatted = formatInrFromPaise(reversal.amount);
  const dateFormatted = formatIstDate(reversal.reversalDate);
  const subject = `${clubName} — Payment Reversed (${reversal.receiptNumber})`;

  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#991b1b;">Payment Reversed Notice</h1>
    <p style="margin:0 0 16px;">Dear ${escapeHtml(reversal.memberName)},</p>
    <p style="margin:0 0 16px;">Please note that the following payment recorded with ${escapeHtml(clubName)} has been reversed:</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border:1px solid #fecaca;border-radius:8px;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <tr style="border-bottom:1px solid #fecaca;">
        <td style="color:#64748b;">Original Receipt #</td>
        <td style="font-weight:600;text-align:right;font-family:monospace;">${escapeHtml(reversal.receiptNumber)}</td>
      </tr>
      <tr style="border-bottom:1px solid #fecaca;">
        <td style="color:#64748b;">Reversal Voucher #</td>
        <td style="font-weight:600;text-align:right;font-family:monospace;">${escapeHtml(reversal.reversalVoucherNumber)}</td>
      </tr>
      <tr style="border-bottom:1px solid #fecaca;">
        <td style="color:#64748b;">Amount Reversed</td>
        <td style="font-weight:700;text-align:right;">${escapeHtml(amountFormatted)}</td>
      </tr>
      <tr style="border-bottom:1px solid #fecaca;">
        <td style="color:#64748b;">Reversal Date</td>
        <td style="text-align:right;">${escapeHtml(dateFormatted)}</td>
      </tr>
      <tr>
        <td style="color:#64748b;">Reason</td>
        <td style="text-align:right;">${escapeHtml(reversal.reason || '—')}</td>
      </tr>
    </table>
    <p style="margin:0;font-size:12px;color:#64748b;">If you have any questions, please contact ${escapeHtml(club?.email || clubName)}.</p>
  `;

  const html = wrapEmailHtml({ club, title: subject, bodyHtml });
  const text = [
    `${clubName} - Payment Reversed Notice`,
    '',
    `Dear ${reversal.memberName},`,
    `The following payment has been reversed:`,
    `Original Receipt #: ${reversal.receiptNumber}`,
    `Reversal Voucher #: ${reversal.reversalVoucherNumber}`,
    `Amount Reversed: ${amountFormatted}`,
    `Reversal Date: ${dateFormatted}`,
    `Reason: ${reversal.reason || '—'}`
  ].join('\n');

  return { subject, html, text };
};

export const buildReminderEmail = ({ club, reminder, unsubscribeUrl }) => {
  const clubName = club?.clubName || 'Club Management';
  const balanceFormatted = formatInrFromPaise(reminder.balance);
  const targetDateLabel = reminder.kind === 'ENDING_SOON' ? 'End Date' : 'Due Date';
  const targetDateFormatted = formatIstDate(reminder.targetDate);

  const kindHeadingMap = {
    DUE_SOON: 'Upcoming Subscription Payment Reminder',
    DUE_TODAY: 'Subscription Payment Due Today',
    OVERDUE: 'Overdue Subscription Payment Reminder',
    ENDING_SOON: 'Subscription Ending Soon Reminder'
  };
  const heading = kindHeadingMap[reminder.kind] || 'Subscription Payment Reminder';
  const subject = `${clubName} — ${heading} (${reminder.planTitle})`;

  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">${escapeHtml(heading)}</h1>
    <p style="margin:0 0 16px;">Dear ${escapeHtml(reminder.memberName)},</p>
    <p style="margin:0 0 16px;">This is a polite reminder regarding your ${escapeHtml(reminder.planTitle)} subscription with ${escapeHtml(clubName)}.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="8" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Plan</td>
        <td style="font-weight:600;text-align:right;">${escapeHtml(reminder.planTitle)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Amount Due</td>
        <td style="font-weight:700;text-align:right;color:#0f172a;">${escapeHtml(balanceFormatted)}</td>
      </tr>
      <tr>
        <td style="color:#64748b;">${escapeHtml(targetDateLabel)}</td>
        <td style="text-align:right;">${escapeHtml(targetDateFormatted)}</td>
      </tr>
    </table>
    <p style="margin:0 0 16px;font-size:13px;color:#475569;">
      Please reach out to ${escapeHtml(club?.email || clubName)}${club?.phone ? ` or call ${escapeHtml(club.phone)}` : ''} if you have already completed this payment or need any assistance.
    </p>
    ${unsubscribeUrl ? `
    <p style="margin:0;font-size:11px;color:#94a3b8;">
      Prefer not to receive subscription reminder emails? <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748b;text-decoration:underline;">Unsubscribe from reminders</a>.
    </p>` : ''}
  `;

  const html = wrapEmailHtml({ club, title: subject, bodyHtml });
  const text = [
    `${clubName} - ${heading}`,
    '',
    `Dear ${reminder.memberName},`,
    `This is a polite reminder regarding your ${reminder.planTitle} subscription with ${clubName}.`,
    '',
    `Plan: ${reminder.planTitle}`,
    `Amount Due: ${balanceFormatted}`,
    `${targetDateLabel}: ${targetDateFormatted}`,
    '',
    `Questions? Contact ${club?.email || clubName}${club?.phone ? ` (${club.phone})` : ''}.`,
    unsubscribeUrl ? `Unsubscribe from reminders: ${unsubscribeUrl}` : ''
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
};

export const buildEnquiryAlertEmail = ({ club, enquirySummary, adminEnquiriesUrl, extraCount = 0 }) => {
  const clubName = club?.clubName || 'Club Management';
  const receivedFormatted = formatIstDateTime(enquirySummary.createdAt || new Date());
  const rawMessage = String(enquirySummary.message || '').slice(0, 1000);
  const subject = `${clubName} — New Website Enquiry: ${String(enquirySummary.subject || '').slice(0, 80)}`;

  const summaryBanner = extraCount > 0
    ? `<p style="margin:0 0 16px;padding:10px 12px;background-color:#fef3c7;border:1px solid #fde68a;border-radius:6px;font-size:12px;color:#92400e;"><strong>Note:</strong> ${extraCount} additional enquiry(s) were received during the alert rate-limit window and are queued in the Admin Portal.</p>`
    : '';

  const bodyHtml = `
    <h1 style="margin:0 0 12px;font-size:18px;font-weight:600;color:#0f172a;">New Public Website Enquiry</h1>
    ${summaryBanner}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="6" style="border:1px solid #e2e8f0;border-radius:8px;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;width:110px;">Visitor</td>
        <td style="font-weight:600;">${escapeHtml(enquirySummary.name)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Email</td>
        <td>${escapeHtml(enquirySummary.email)}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Phone</td>
        <td>${escapeHtml(enquirySummary.phone || '—')}</td>
      </tr>
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="color:#64748b;">Subject</td>
        <td>${escapeHtml(enquirySummary.subject)}</td>
      </tr>
      <tr>
        <td style="color:#64748b;">Received</td>
        <td>${escapeHtml(receivedFormatted)}</td>
      </tr>
    </table>
    <div style="padding:12px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:13px;white-space:pre-wrap;margin-bottom:18px;">${escapeHtml(rawMessage)}</div>
    <p style="margin:0;">
      <a href="${escapeHtml(adminEnquiriesUrl)}" style="display:inline-block;padding:10px 18px;background-color:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;font-size:13px;">
        View in Admin Portal
      </a>
    </p>
  `;

  const html = wrapEmailHtml({ club, title: subject, bodyHtml });
  const text = [
    `${clubName} - New Website Enquiry`,
    extraCount > 0 ? `(${extraCount} additional enquiries received during rate-limit window)` : '',
    '',
    `Visitor: ${enquirySummary.name}`,
    `Email: ${enquirySummary.email}`,
    `Phone: ${enquirySummary.phone || '—'}`,
    `Subject: ${enquirySummary.subject}`,
    `Received: ${receivedFormatted}`,
    '',
    'Message:',
    rawMessage,
    '',
    `Review in Admin Portal: ${adminEnquiriesUrl}`
  ]
    .filter((line) => line !== '')
    .join('\n');

  return { subject, html, text };
};
