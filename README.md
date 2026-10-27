# CarePoint HMS - Hospital Management System

CarePoint HMS is a professional, full-stack Hospital Management System built with Node.js, Express, MongoDB, and vanilla HTML/CSS/JavaScript. It provides secure role-based access control for managing patients, doctors, appointments, medical records, prescriptions, pharmacy inventory, and billing.

## Table of Contents

- [Features](#features)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Configuration](#environment-configuration)
- [MongoDB Setup](#mongodb-setup)
- [Database Initialization (Seeding)](#database-initialization-seeding)
- [Running the Application](#running-the-application)
- [Account Registration & Secure Admin Provisioning](#account-registration--secure-admin-provisioning)
- [Role Permissions & Authentication Workflow](#role-permissions--authentication-workflow)
- [API Endpoints](#api-endpoints)
- [Testing](#testing)
- [Troubleshooting](#troubleshooting)
- [Deployment Guidance](#deployment-guidance)
- [Security Considerations](#security-considerations)
- [Known Limitations](#known-limitations)

## Features

### Core Functionality
- **Secure Authentication**: JWT-based authentication with bcrypt password hashing, session management, and account approval workflow
- **Role-Based Access Control (RBAC)**: Server-enforced authorization for Admin, Doctor, Patient, Receptionist, Pharmacist, Lab Staff, and Nurse roles
- **Patient Management**: Patient registration, profiles, medical history, and self-service patient portal
- **Doctor Management**: Doctor profiles, specializations, availability, and schedules
- **Appointment Scheduling**: Book, view, update, cancel appointments with conflict detection and time slot management
- **Medical Records**: Electronic medical records with diagnosis, treatment plans, vitals, and clinical notes
- **Prescription Management**: Create and manage prescriptions linked to medical records
- **Pharmacy/Inventory**: Medicine inventory management with stock tracking, low stock alerts, and reorder levels
- **Billing System**: Generate invoices, track payments, apply discounts/taxes, and manage billing status
- **Activity Logging**: Track system activities for audit trails
- **Dashboard Analytics**: Role-specific dashboards with relevant metrics

### Security Features
- Passwords hashed using bcryptjs (never stored in plaintext)
- JWT tokens for stateless authentication
- Server-side role validation on all protected routes
- Data isolation - patients can only access their own records
- Doctors can only access their assigned patients and appointments
- Patient self-registration requires admin approval
- Staff accounts created only by authorized administrators
- Input validation using express-validator
- Secure error handling

## Technology Stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express.js |
| Database | MongoDB (MongoDB Atlas supported) |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Validation | express-validator |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Icons | Remix Icon |

## Architecture

```
Hospital_Management_System/
├── config/          # Database configuration
├── middleware/      # Auth and RBAC middleware
├── models/          # Mongoose schemas
├── public/          # Static frontend files (HTML, CSS, JS)
├── routes/          # API route handlers
├── server.js        # Application entry point
├── seed.js          # Database seeding script
└── .env             # Environment variables (not committed)
```

## Prerequisites

- [Node.js](https://nodejs.org/) (v14 or higher recommended)
- [npm](https://www.npmjs.com/) (comes with Node.js)
- [MongoDB](https://www.mongodb.com/) (local installation or [MongoDB Atlas](https://www.mongodb.com/atlas) account)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Hospital_Management_System
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

## Environment Configuration

1. **Create environment file**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. **Configure environment variables**

   Edit `.env` with your configuration:
   ```env
   PORT=3000
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/hospital_management?retryWrites=true&w=majority
   JWT_SECRET=your_secure_random_jwt_secret_here
   JWT_EXPIRES_IN=24h
   ```

   | Variable | Description | Required |
   |---|---|---|
   | `PORT` | Server port number | No (default: 3000) |
   | `MONGODB_URI` | MongoDB connection string (Atlas or local) | Yes |
   | `JWT_SECRET` | Secret key for signing JWT tokens (use a strong random string) | Yes |
   | `JWT_EXPIRES_IN` | JWT token expiration time | No (default: 24h) |

   > **Important:** Never commit your `.env` file. Use a strong, unique JWT secret in production.

## MongoDB Setup

### Option 1: MongoDB Atlas (Recommended)
1. Create a free account at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a new cluster
3. Create a database user with read/write permissions
4. Whitelist your IP address in Network Access (or use `0.0.0.0/0` for development)
5. Get your connection string and add it to `MONGODB_URI` in `.env`

### Option 2: Local MongoDB
1. Install [MongoDB Community Edition](https://www.mongodb.com/try/download/community)
2. Start MongoDB service
3. Use connection string: `mongodb://localhost:27017/hospital_management`

## Database Initialization (Seeding)

The seed script populates the database with sample data for testing:

```bash
npm run seed
```

This creates Admin, Receptionist, Pharmacist, Doctors, Patients, Medicines, Appointments, Medical Records, Prescriptions, and Bills.

**Default seeded credentials (for development/testing only):**

| Role | Username | Password |
|---|---|---|
| Admin | admin | admin123 |
| Receptionist | receptionist | recep123 |
| Pharmacist | pharmacist | pharma123 |
| Doctor | dr.john | doctor123 |
| Doctor | dr.emily | doctor123 |
| Patient | patient.alice | patient123 |
| Patient | patient.charlie | patient123 |

> **Warning:** Change or remove seeded credentials before deploying to production.

## Running the Application

```bash
npm start
```

The application will be available at [http://localhost:3000](http://localhost:3000)

## Account Registration & Secure Admin Provisioning

### Patient Self-Registration
1. Go to the login page
2. Click "Create Account (Patient)"
3. Fill in the registration form
4. Submit - account will be created in **pending approval** status
5. An administrator must approve the account before login

### Staff Account Creation
Staff accounts (Doctor, Receptionist, Pharmacist, Lab Staff, Nurse) **cannot** be self-registered. Only authorized administrators can create them via `POST /api/auth/register` with admin authentication.

### Admin Account Provisioning
Admin accounts should be provisioned securely via seed script for initial setup or direct secure provisioning. Never expose admin creation via public endpoints.

## Role Permissions & Authentication Workflow

### Authentication Flow
1. User enters credentials on login page
2. Server validates credentials and checks account status/approval
3. Password verified with bcrypt
4. JWT token issued on success
5. User redirected to role-specific dashboard
6. All requests include JWT in Authorization header
7. Middleware validates token and enforces RBAC

### Role Permissions

| Feature | Admin | Doctor | Receptionist | Pharmacist | Patient | Lab Staff | Nurse |
|---|---|---|---|---|---|---|---|
| Admin Dashboard | ✓ | ✓ (Own Scope) | ✓ | ✓ (Pharmacy) | ✗ | Limited | Limited |
| Patient Portal | ✓ | ✗ | ✗ | ✗ | ✓ (Own) | ✗ | ✗ |
| View All Patients | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Create/Edit Patients | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Manage Doctors | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Appointments | ✓ | ✓ (Own) | ✓ | ✗ | ✓ (Own/Cancel) | ✗ | ✗ |
| Medical Records | ✓ | ✓ | ✗ | ✗ | ✓ (Own) | ✗ | ✗ |
| Prescriptions | ✓ | ✓ | ✗ | ✓ | ✓ (Own) | ✗ | ✗ |
| Pharmacy/Inventory | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| Billing | ✓ | ✗ | ✓ | ✗ | ✓ (Own) | ✗ | ✗ |
| User Management/Approvals | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |

> **Note:** All permissions are enforced server-side. Frontend restrictions are UX measures only.

## API Endpoints

### Authentication
| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | User login |
| POST | `/api/auth/register-patient` | Public | Patient self-registration (pending approval) |
| GET | `/api/auth/me` | Protected | Get current user |
| POST | `/api/auth/register` | Admin | Create staff/admin accounts |
| POST | `/api/auth/approve/:id` | Admin | Approve pending account |
| POST | `/api/auth/reject/:id` | Admin | Reject pending account |
| PUT | `/api/auth/change-password` | Protected | Change password |

### Patients
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/patients` | Admin, Receptionist, Doctor | List patients |
| GET | `/api/patients/me` | Patient | Get own profile/history |
| GET | `/api/patients/:id` | Role-based (own for patients) | Get patient details |
| POST | `/api/patients` | Admin, Receptionist | Create patient |
| PUT | `/api/patients/:id` | Admin, Receptionist | Update patient |
| DELETE | `/api/patients/:id` | Admin | Deactivate patient |
| GET | `/api/patients/:id/history` | Admin, Doctor, Patient (own) | Get patient history |

### Doctors, Appointments, Medical Records, Prescriptions, Medicines, Billing, Dashboard
See full API implementation in routes for detailed endpoints. All protected routes require `Authorization: Bearer <token>` header.

### Example Request
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin123"}'
```

## Testing

Run the RBAC test suite (server must be running):
```bash
node test-rbac.js
```

## Troubleshooting

| Issue | Solution |
|---|---|
| MongoDB connection fails | Check `MONGODB_URI`, whitelist IP in Atlas, ensure cluster is running |
| JWT errors | Verify `JWT_SECRET` in `.env` |
| Port in use | Change `PORT` in `.env` or kill process on that port |
| Cannot login after patient registration | Patient accounts require admin approval |
| Module not found | Run `npm install` |

## Deployment Guidance

- Use strong, unique `JWT_SECRET`
- Configure MongoDB Atlas for production with restricted IPs
- Set up HTTPS
- Enable proper CORS for your domain
- Remove/change seeded credentials
- Use process manager like PM2
- Set `NODE_ENV=production`

## Security Considerations

- Passwords hashed with bcrypt
- Server-side RBAC enforcement
- Data isolation by role
- Input validation
- Account approval workflow for self-registrations
- Staff accounts created only by admins
- No plaintext secrets in code

## Known Limitations

- No email verification/password reset
- No rate limiting (recommended for production)
- No file uploads for medical documents
- No 2FA
- Token-based auth only
- CORS open in development
