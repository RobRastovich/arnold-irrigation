# AWS Amplify Deployment Guide

## Prerequisites
- AWS Account with Amplify access
- GitHub repository with this code
- RDS PostgreSQL database already created
- AWS credentials for S3 access (if using S3)

## Deployment Steps

### 1. Push Code to GitHub
```bash
git add .
git commit -m "Initial commit"
git push origin main
```

### 2. Create Amplify App
1. Go to AWS Amplify Console: https://console.aws.amazon.com/amplify/
2. Click "New app" → "Host web app"
3. Select GitHub and authorize Amplify to access your repository
4. Select the `arnold-irrigation` repository and branch (usually `main`)
5. Amplify will auto-detect the build settings from `amplify.yml`

### 3. Configure Build Settings
Amplify will auto-detect these settings from `amplify.yml`:
- **Build command**: `npm run build`
- **Output directory**: `.next`
- **Node version**: Latest (or specify in package.json)

### 4. Set Environment Variables
In Amplify Console, go to your app → App settings → Environment variables:

**Required variables:**
```
DATABASE_URL=postgresql://USER:PASSWORD@RDS_ENDPOINT:5432/arnold_irrigation
JWT_SECRET=your-strong-random-secret-key
APP_AWS_REGION=us-west-2
APP_AWS_ACCESS_KEY_ID=your-aws-access-key
APP_AWS_SECRET_ACCESS_KEY=your-aws-secret-key
APP_AWS_S3_BUCKET=arnold-irrigation
APP_AWS_SES_FROM_EMAIL=notices@arnoldid.com
APP_AWS_SMS_ORIGINATION_IDENTITY=+15415550100
APP_PUBLIC_URL=https://main.dy2hpp2anstzb.amplifyapp.com
```

**Important notes:**
- Use your actual RDS endpoint for `DATABASE_URL`
- Generate a strong random string for `JWT_SECRET` (use a password manager or `openssl rand -base64 32`)
- AWS credentials should have S3 permissions for the bucket, plus SES and SMS send permissions. See [COMMUNICATIONS.md](COMMUNICATIONS.md).

### 5. Database Security Group
Ensure your RDS security group allows inbound traffic from:
- Amplify deployment IPs (dynamic - may need to open to 0.0.0.0/0 temporarily during setup)
- Your local IP for development

### 6. Deploy
1. Click "Save and deploy" in Amplify Console
2. Amplify will build and deploy your Next.js app
3. The build process takes 2-5 minutes
4. You'll get a URL like: `https://main.xxxxxx.amplifyapp.com`

### 7. Custom Domain (Optional)
1. In Amplify Console → Domain management
2. Add your custom domain (e.g., `portal.arnoldid.com`)
3. Configure DNS records as instructed by Amplify
4. Enable SSL certificate (automatic)

## Git workflow

`main` is production. `development` is the Amplify sandbox. Direct pushes to either branch are blocked; changes land only through pull requests.

1. Create a feature branch from up-to-date `main`:
   ```bash
   git checkout main
   git pull
   git checkout -b feature/your-change
   ```
2. Open a pull request **into `development`**. Merging it deploys the sandbox:
   `https://development.dy2hpp2anstzb.amplifyapp.com`
3. Verify the change on the sandbox.
4. Open a pull request **into `main`** from the same feature branch (or from `development` if you are promoting everything that is already on sandbox). Merging it deploys production.

Do not push commits straight to `main` or `development`. If `development` has other in-flight work you do not want in production, promote the **feature branch** to `main`, not the whole `development` branch.

## Environment-Specific Deployments

### Production
- Git branch: `main`
- Amplify branch stage: PRODUCTION
- Database: production RDS database `arnold-irrigation`
- URL: `https://main.dy2hpp2anstzb.amplifyapp.com`
- Custom domain (if configured)

### Sandbox
- Git branch: `development`
- Amplify branch stage: DEVELOPMENT (same Amplify app, separate hosting environment)
- Database: `arnold_irrigation_dev` on the same RDS instance (isolated from production data)
- URL: `https://development.dy2hpp2anstzb.amplifyapp.com`
- App-level Amplify env vars are shared (S3, AWS keys). The sandbox branch overrides `DATABASE_URL`, `JWT_SECRET`, and `APP_PUBLIC_URL`.
- Set `PRODUCTION_DATABASE_URL` on the **development** branch only (the production `DATABASE_URL`). The admin Sandbox page uses it to copy production into `arnold_irrigation_dev`. Never set this on `main`.
- Auto-build is on for `development` and `main` only. Feature branches do not deploy unless you connect them.

## Troubleshooting

### Build Failures
- Check build logs in Amplify Console
- Ensure all dependencies are in `package.json`
- Verify Node version compatibility

### Database Connection Issues
- Verify RDS security group allows Amplify IPs
- Check `DATABASE_URL` format is correct
- Ensure database is accessible from public internet (or use VPC)

### Environment Variables Not Loading
- Variables must be set in Amplify Console, not in `.env` file
- `.env` file is gitignored and not deployed
- Redeploy after adding new environment variables

## Continuous Deployment
Amplify auto-builds only the connected `development` and `main` branches:
- Merge to `development` → sandbox deploy
- Merge to `main` → production deploy
- Feature branches do not auto-deploy

## Monitoring
- Amplify Console provides build logs and deployment history
- Enable CloudWatch for application logs
- Set up alarms for build failures
