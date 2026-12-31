# Arnold Irrigation

Irrigation Management System

## Setup

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your database credentials
```

3. Initialize Prisma:
```bash
npx prisma generate
npx prisma db push
```

4. Run development server:
```bash
npm run dev
```

## Git workflow

Do not commit directly to `main` or `development`. Branch from `main`, open a pull request into `development` (sandbox), then open a pull request into `main` (production) after it is approved.

See [DEPLOYMENT.md](DEPLOYMENT.md) for branch protection, Amplify environments, and the full merge path.

Patron email and SMS setup is in [COMMUNICATIONS.md](COMMUNICATIONS.md).

Staff MCP access is in [MCP.md](MCP.md).

Upper Deschutes-Crooked SNOTEL snowpack is stored from the [NRCS AWDB REST API](https://wcc.sc.egov.usda.gov/awdbRestApi/swagger-ui/index.html#/Data/getData). After `npx prisma db push`, run `npm run db:import-snotel` to load the historical daily series.
