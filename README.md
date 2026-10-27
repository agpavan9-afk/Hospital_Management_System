# CarePoint HMS - Hospital Management System

CarePoint HMS is a professional, production-oriented full-stack Hospital Management System built with Node.js, Express, MongoDB, and vanilla HTML/CSS/JavaScript. It provides role-based access control for managing patients, doctors, appointments, medical records, prescriptions, pharmacy inventory, and billing.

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
- **Medical Records**: Electronic medical records (EMR) with diagnosis, treatment plans, vitals, and clinical notes
- **Prescription Management**: Create and manage prescriptions linked to medical records
- **Pharmacy/Inventory**: Medicine inventory management with stock tracking, low stock alerts, and reorder levels
- **Billing System**: Generate invoices, track payments, apply discounts/taxes, and manage billing status
- **Activity Logging**: Track system activities for audit trails
- **Dashboard Analytics**: Role-specific dashboards with relevant metrics and statistics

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
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB (MongoDB Atlas supported) |
| **Authentication** | JSON Web Tokens (JWT), bcryptjs |
| **Validation** | express-validator |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript |
| **Icons** | Remix Icon |

## Architecture

```
Hospital_Management_System/
├── config/          # Database configuration
├── middleware/      # Auth and RBAC middleware
├── models/          # Mongoose schemas (User, Patient, Doctor, etc.)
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
- Git (optional, for version control)

## Installation

1. **Clone or download the project**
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
   | `JWT_EXPIRES_IN` | JWT token expiration time (e.g., 24h, 7d) | No (default: 24h) |

   > **Important**: Never commit your `.env` file or expose credentials. Use a strong, unique JWT secret in production.

## MongoDB Setup

### Option 1: MongoDB Atlas (Recommended)
1. Create a free account at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a new cluster
3. Create a database user with read/write permissions
4. Whitelist your IP address (or use `0.0.0.0/0` for development)
5. Get your connection string and add it to `MONGODB_URI` in `.env`

### Option 2: Local MongoDB
1. Install [MongoDB Community Edition](https://www.mongodb.com/try/download/community)
2. Start MongoDB service
3. Use connection string: `mongodb://localhost:27017/hospital_management`

## Database Initialization (Seeding)

The seed script populates the database with sample data for testing and demonstration.

```bash
npm run seed
```

This will create:
- Admin, Receptionist, Pharmacist users
- 3 Doctors with profiles
- 5 Patients
- Medicine inventory
- Sample appointments, medical records, prescriptions, and bills

**Default seeded credentials (for development/testing only):**
| Role | Username | Password |
|---|---|---|
| Admin | admin | admin123 |
| Receptionist | receptionist | recep123 |
| Pharmacist | pharmacist | pharma123 |
| Doctor | dr.john | doctor123 |
| Doctor | dr.emily | doctor123 |
| Doctor | dr.robert | doctor123 |
| Patient | patient.alice | patient123 |
| Patient | patient.charlie | patient123 |

> **Warning**: Change or remove seeded credentials before deploying to production.

## Running the Application

### Development Mode
```bash
npm start
```

The application will be available at `http://localhost:3000`

### First Run
1. Ensure MongoDB is running and `MONGODB_URI` is configured
2. (Optional) Run seed script to populate sample data
3. Start the server with `npm start`
4. Navigate to `http://localhost:3000`

## Account Registration & Secure Admin Provisioning

### Patient Self-Registration
1. Go to the login page
2. Click "Create Account (Patient)"
3. Fill in the registration form with personal details
4. Submit the form
5. Account will be created in **pending approval** status
6. An administrator must approve the account before login is possible

### Staff Account Creation (Doctor, Receptionist, Pharmacist, Lab Staff, Nurse)
Staff accounts **cannot** be self-registered. Only authorized administrators can create them:

1. Admin logs into the system
2. Use the admin interface or API endpoint `POST /api/auth/register` (requires admin authentication)
3. Provide role-specific details and credentials
4. Account is created as active and approved

### Admin Account Provisioning
Admin accounts should be provisioned securely:
- Use the seed script for initial setup in development, then change credentials
- Or create via direct database manipulation / secure admin creation process
- Never expose admin creation via public endpoints

## Role Permissions & Authentication Workflow

### Authentication Flow
1. User enters credentials on login page
2. Server validates credentials against MongoDB
3. Checks account is active and approved
4. Verifies password using bcrypt
5. Issues JWT token on successful authentication
6. User redirected to role-specific dashboard
7. All subsequent requests include JWT in Authorization header
8. Middleware validates token and enforces role-based access

### Role Permissions

| Feature | Admin | Doctor | Receptionist | Pharmacist | Patient | Lab Staff | Nurse |
|---|---|---|---|---|---|---|---|
| Dashboard (Admin/Staff) | ✓ | ✓ (Own) | ✓ | ✓ (Pharmacy) | ✗ | Limited | Limited |
| Patient Portal | ✓ | ✗ | ✗ | ✗ | ✓ (Own) | ✗ | ✗ |
| View All Patients | ✓ | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ |
| Create/Edit Patients | ✓ | ✗ | ✓ | ✗ | ✗ | ✗ | ✗ |
| View Doctors | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Manage Doctors | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| View Appointments | ✓ | ✓ (Own) | ✓ | ✗ | ✓ (Own) | ✗ | ✗ |
| Create Appointments | ✓ | ✓ | ✓ | ✗ | ✓ (Own) | ✗ | ✗ |
| Manage Appointments | ✓ | ✓ (Own) | ✓ | ✗ | Cancel Only (Own) | ✗ | ✗ |
| Medical Records | ✓ | ✓ | ✗ | ✗ | ✓ (Own) | ✗ | ✗ |
| Create Medical Records | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Prescriptions | ✓ | ✓ | ✗ | ✓ | ✓ (Own) | ✗ | ✗ |
| Pharmacy/Inventory | ✓ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| Billing | ✓ | ✗ | ✓ | ✗ | ✓ (Own) | ✗ | ✗ |
| Manage Users | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Approve Registrations | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |

> **Note**: All permissions are enforced server-side. Frontend restrictions are additional UX measures, not security controls.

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
| GET | `/api/patients` | Admin, Receptionist, Doctor | List all patients |
| GET | `/api/patients/me` | Patient | Get own profile and history |
| GET | `/api/patients/:id` | Admin, Receptionist, Doctor, Patient (own) | Get patient details |
| POST | `/api/patients` | Admin, Receptionist | Create patient |
| PUT | `/api/patients/:id` | Admin, Receptionist | Update patient |
| DELETE | `/api/patients/:id` | Admin | Deactivate patient |
| GET | `/api/patients/:id/history` | Admin, Doctor, Patient (own) | Get patient history |

### Doctors
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/doctors` | Protected | List doctors |
| GET | `/api/doctors/:id` | Protected | Get doctor details |
| POST | `/api/doctors` | Admin | Create doctor |
| PUT | `/api/doctors/:id` | Admin | Update doctor |
| DELETE | `/api/doctors/:id` | Admin | Deactivate doctor |
| GET | `/api/doctors/:id/availability` | Protected | Get doctor availability |

### Appointments
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/appointments` | Protected (filtered by role) | List appointments |
| GET | `/api/appointments/available-slots` | Protected | Get available time slots |
| GET | `/api/appointments/:id` | Protected (own access) | Get appointment details |
| POST | `/api/appointments` | Admin, Receptionist, Doctor, Patient (own) | Book appointment |
| PUT | `/api/appointments/:id` | Admin, Receptionist | Update appointment |
| PATCH | `/api/appointments/:id/status` | Admin, Receptionist, Doctor, Patient (cancel only) | Update status |

### Medical Records
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/medical-records` | Doctor, Patient (own), Admin | List medical records |
| GET | `/api/medical-records/:id` | Role-based | Get record details |
| POST | `/api/medical-records` | Doctor | Create medical record |
| PUT | `/api/medical-records/:id` | Doctor | Update medical record |

### Prescriptions
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/prescriptions` | Doctor, Patient (own), Pharmacist, Admin | List prescriptions |
| POST | `/api/prescriptions` | Doctor | Create prescription |
| PATCH | `/api/prescriptions/:id/status` | Pharmacist, Doctor | Update prescription status |

### Medicines/Pharmacy
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/medicines` | Pharmacist, Admin, Doctor | List medicines |
| POST | `/api/medicines` | Pharmacist, Admin | Add medicine |
| PUT | `/api/medicines/:id` | Pharmacist, Admin | Update medicine |

### Billing
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/billing` | Admin, Receptionist, Patient (own) | List bills |
| GET | `/api/billing/:id` | Role-based | Get bill details |
| POST | `/api/billing` | Admin, Receptionist | Create bill |
| PUT | `/api/billing/:id` | Admin, Receptionist | Update bill |

### Dashboard
| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/api/dashboard/stats` | Protected | Get role-specific dashboard statistics |

### Example API Request

```bash
# Login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "your_password"}'

# Get patients (with token)
curl -X GET http://localhost:3000/api/patients \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Testing

### Run RBAC Tests
The project includes a test script to verify RBAC functionality:

```bash
# Ensure server is running in another terminal
node test-rbac.js
```

The test suite verifies:
- Authentication for all roles
- Role-based access restrictions
- Data isolation (patients see only their data, doctors see only their appointments)
- API authorization

### Manual Testing Checklist
- [ ] Patient self-registration flow
- [ ] Admin approval of pending registrations
- [ ] Login/logout functionality
- [ ] Role-specific dashboard redirection
- [ ] Sidebar navigation per role
- [ ] API authorization (direct URL access blocked)
- [ ] Data isolation verification
- [ ] Form validation
- [ ] Password visibility toggle
- [ ] Password change functionality

## Troubleshooting

| Issue | Solution |
|---|---|
| MongoDB connection fails | Check `MONGODB_URI` in `.env`, verify network access in Atlas, ensure MongoDB is running locally |
| JWT errors | Verify `JWT_SECRET` is set in `.env`, check token expiration |
| Port already in use | Change `PORT` in `.env` or kill process using the port |
| Cannot login after registration | Patient accounts need admin approval. Check `approvalStatus` in database |
| Module not found errors | Run `npm install` to install dependencies |
| CORS issues | CORS is enabled for all origins in development (configure appropriately for production) |

## Deployment Guidance

### Pre-deployment Checklist
- [ ] Change all default passwords
- [ ] Set strong `JWT_SECRET` (use cryptographically secure random string)
- [ ] Update `MONGODB_URI` to production database
- [ ] Configure CORS for specific origins (not wildcard)
- [ ] Enable HTTPS
- [ ] Set `NODE_ENV=production`
- [ ] Review and restrict API rate limiting (consider adding)
- [ ] Backup strategy for database
- [ ] Remove or secure seed data
- [ ] Update admin credentials

### Deployment Options
- **Heroku**: Add MongoDB Atlas URI, set environment variables
- **Railway/Render**: Similar environment variable configuration
- **AWS/Azure/GCP**: Deploy as Node.js app with managed MongoDB
- **VPS**: Use PM2 for process management, Nginx as reverse proxy

### Environment Variables for Production
```env
PORT=80 (or as required)
MONGODB_URI=<production_mongodb_atlas_uri>
JWT_SECRET=<strong_random_secret_min_32_chars>
JWT_EXPIRES_IN=24h
NODE_ENV=production
```

## Security Considerations

- **Passwords**: All passwords are hashed with bcrypt (salt rounds: 10). Never stored in plaintext.
- **Authentication**: JWT-based stateless authentication. Tokens expire based on configuration.
- **Authorization**: Server-side RBAC enforced on all protected routes. Frontend checks are for UX only.
- **Data Isolation**: Strict filtering ensures users only access authorized data.
- **Input Validation**: All inputs validated using express-validator.
- **Error Handling**: Generic error messages prevent information leakage.
- **Account Approval**: Patient self-registrations require admin approval.
- **Staff Provisioning**: Staff accounts created only by administrators.
- **HTTPS**: Use HTTPS in production to protect tokens in transit.
- **Secrets Management**: Store secrets in environment variables, never in code.
- **Database Security**: Use MongoDB Atlas with IP whitelisting and strong credentials.

## Known Limitations

- No email verification for patient registration (approval is manual by admin)
- No password reset functionality implemented
- No rate limiting on API endpoints (recommended for production)
- No file upload functionality for medical documents
- No two-factor authentication (2FA)
- Session management is token-based only (no server-side session store)
- CORS is open in development mode
- No audit log viewer UI (logs stored in database)
- Prescription status updates don't automatically update inventory

---

**Note**: This system is designed for educational and development purposes. For actual production use in healthcare settings, ensure compliance with applicable regulations (HIPAA, GDPR, local healthcare data protection laws) and conduct thorough security audits.
# Hospital_Management_System
Hospital Management System (HMS) is a web application that helps manage hospital activities such as patient registration, doctor appointments, medical records, prescriptions, and billing. It provides separate access for administrators, doctors, and patients, making hospital management easier, faster, and more efficient.
