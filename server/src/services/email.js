export async function sendGuestEnquiryAccessEmail({ email, name, token }) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  const clientUrl = process.env.CLIENT_URL

  if (!apiKey || !from || !clientUrl) {
    return { sent: false, reason: 'Email is not configured.' }
  }

  const link = `${clientUrl.replace(/\/$/, '')}/enquiry/${token}`

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Your Splinder Safaris safari enquiry',
      text: `Hello ${name},\n\nThank you for contacting Splinder Safaris. Use this private link to view your safari enquiry and communicate with our team:\n\n${link}\n\nThis link expires in 30 days. Keep it private.\n\nSplinder Safaris Team`
    })
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Email delivery failed: ${response.status} ${error}`)
  }

  return { sent: true }
}
