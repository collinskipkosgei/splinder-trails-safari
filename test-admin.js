
import 'dotenv/config'

const response = await fetch('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD
  })
})

const data = await response.json()

console.log('Login status:', response.status)

if (response.status !== 200) {
  console.log(data)
  process.exit(1)
}

console.log('Admin:', data.admin)

const verification = await fetch('http://localhost:5000/api/auth/me', {
  headers: {
    Authorization: `Bearer ${data.token}`
  }
})

console.log('JWT verification status:', verification.status)
console.log('Verification:', await verification.json())
