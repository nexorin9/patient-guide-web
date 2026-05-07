# Patient Guide Web - Real-time Outpatient Guidance

A real-time outpatient guidance web application that integrates with HIS queuing systems and examination scheduling data. Input a registration ID, output personalized next-step guidance for the patient (which floor, which window, how long to wait).

## Project Overview

This project provides real-time outpatient guidance services, solving the pain point where patients "don't know where to go next or how long to wait" during their visit.

**Core Features**:
- Patients scan QR code or enter registration ID to automatically get personalized visit guidance
- Display current step, next destination, floor/window number, and estimated wait time
- Real-time countdown of wait time to reduce patient anxiety
- Support multi-step transitions (e.g., blood draw → ECG → return to consultation room)
- Waiting hall mode (large screen displaying department wait counts)

## Tech Stack

- **Backend**: Node.js + TypeScript + Express
- **Database**: SQLite (simulated HIS data)
- **Frontend**: Vanilla HTML/CSS/JavaScript (no framework dependencies)
- **Testing**: Jest + Playwright

## Core Modules

```
patient-guide-web/
├── src/
│   ├── adapters/       # HIS data adapters
│   ├── engine/         # Wait time estimation engine & path guidance engine
│   ├── api/            # Express API server & CLI
│   ├── web/            # Frontend pages (patient UI + large screen mode)
│   └── utils/          # Utilities (logging, config, validation, desensitization)
├── data/               # SQLite simulated database
├── config/             # Department config, layout config, i18n
├── templates/          # HTML templates
└── tests/              # Unit tests, integration tests, E2E tests
```

## Installation & Usage

### Requirements

- Node.js 18+
- npm

### Installation Steps

```bash
# Enter project directory
cd patient-guide-web

# Install dependencies
npm install

# Initialize simulated database
npm run init-db

# Start development server
npm run dev

# Or build production version
npm run build
node dist/api/server.js
```

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/guide/:patientId` | GET | Get patient visit guidance |
| `/api/queue/:dept` | GET | Get department queue status |
| `/api/patient/:patientId` | GET | Get patient information |
| `/api/health` | GET | Health check |

### CLI Commands

```bash
# Query patient guidance
npm run cli -- guide <patientId>

# Query department queue
npm run cli -- queue <dept>

# List all patients
npm run cli -- list

# Export visit records
npm run cli -- export <patientId> --format json|csv
```

## Configuration

The `config.yaml` file contains:
- Database path
- API port
- Average consultation duration per department
- Department floor/examination room layout

Can be overridden via environment variables:
- `DATABASE_PATH`
- `API_PORT`

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
