export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const privateKey = process.env.EMAILJS_PRIVATE_KEY;
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const contactTemplateId = process.env.EMAILJS_CONTACT_TEMPLATE_ID;
  const autoReplyTemplateId = process.env.EMAILJS_AUTOREPLY_TEMPLATE_ID;

  if (!privateKey || !serviceId || !contactTemplateId || !autoReplyTemplateId) {
    return res.status(500).json({ error: 'Email service is not configured.' });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch {
    return res.status(400).json({ error: 'Invalid request body.' });
  }

  const {
    firstName,
    lastName,
    email,
    phone,
    arrival,
    departure,
    inquiryType,
    message,
  } = body;

  if (!firstName || !lastName || !email || !message) {
    return res.status(400).json({ error: 'Please complete all required fields.' });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email))) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const templateParams = {
    first_name: String(firstName).trim(),
    last_name: String(lastName).trim(),
    from_name: `${String(firstName).trim()} ${String(lastName).trim()}`.trim(),
    from_email: String(email).trim(),
    reply_to: String(email).trim(),
    phone: String(phone || '').trim(),
    arrival: String(arrival || 'Not specified'),
    departure: String(departure || 'Not specified'),
    inquiry_type: String(inquiryType || 'General Inquiry'),
    message: String(message).trim(),
    to_name: `${String(firstName).trim()} ${String(lastName).trim()}`.trim(),
    to_email: String(email).trim(),
  };

  const sendEmail = async (templateId) => {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${privateKey}`,
      },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: process.env.EMAILJS_PUBLIC_KEY,
        accessToken: privateKey,
        template_params: templateParams,
      }),
    });

    const responseText = await response.text();
    if (!response.ok) {
      throw new Error(responseText || `EmailJS returned status ${response.status}.`);
    }
  };

  try {
    await sendEmail(contactTemplateId);
  } catch (error) {
    console.error('EmailJS contact message failed:', error);
    return res.status(502).json({ error: 'Unable to send your message.' });
  }

  try {
    await sendEmail(autoReplyTemplateId);
  } catch (error) {
    console.error('EmailJS auto-reply failed:', error);
  }

  return res.status(200).json({ success: true, message: 'Message sent successfully.' });
}
