# Patron SMS and Email

Staff can send one email or SMS at a time from a Patron record. Each attempt is stored on that patron's Communications related list.

The app uses the existing `APP_AWS_*` IAM user. Add SES and SMS permissions to that user; do not create a second credential set.

## Environment variables

Every server-side variable needs all four Amplify steps: Console env vars, `next.config.js` `env`, `amplify.yml` echo into `.env.production`, then a redeploy.

| Variable | Purpose |
|---|---|
| `APP_AWS_SES_FROM_EMAIL` | Verified SES From address, for example `notices@arnoldid.com` |
| `APP_AWS_SMS_ORIGINATION_IDENTITY` | SMS origination identity: E.164 number, sender ID, or phone-pool ARN |

Set these on both the `development` and `main` Amplify branches, and in local `.env` for development.

## Amazon SES (email)

1. Open the Amazon SES console in `us-west-2` (or the region in `APP_AWS_REGION`).
2. Verify a domain or email identity that the district controls.
3. If the account is still in the SES sandbox, request production access. Sandbox can only send to verified addresses.
4. Set `APP_AWS_SES_FROM_EMAIL` to an address on the verified identity.

## AWS End User Messaging SMS

1. Open **AWS End User Messaging SMS** in the same region.
2. Request or register an origination identity that can send to US numbers:
   - Toll-free number, or
   - 10DLC number with brand and campaign registration
3. Wait until the identity shows as active. US carriers reject unregistered traffic.
4. Set `APP_AWS_SMS_ORIGINATION_IDENTITY` to the number in E.164 form (`+1...`) or to the phone-pool ARN.

## IAM permissions

Attach a policy like this to the IAM user whose keys are in `APP_AWS_ACCESS_KEY_ID` / `APP_AWS_SECRET_ACCESS_KEY`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ArnoldIrrigationSesSend",
      "Effect": "Allow",
      "Action": ["ses:SendEmail", "ses:SendRawEmail"],
      "Resource": "*"
    },
    {
      "Sid": "ArnoldIrrigationSmsSend",
      "Effect": "Allow",
      "Action": ["sms-voice:SendTextMessage"],
      "Resource": "*"
    }
  ]
}
```

Keep the existing S3 permissions on that user.

## Amplify

1. Amplify Console → App settings → Environment variables. Add `APP_AWS_SES_FROM_EMAIL` and `APP_AWS_SMS_ORIGINATION_IDENTITY`.
2. Confirm `next.config.js` and `amplify.yml` include those names (already done in this branch).
3. Redeploy `development` first, then `main` after sandbox verification.

Until SES and SMS are configured, Send Message still records a `FAILED` communication with the AWS or configuration error.

Patron `primaryEmail` and `primaryPhone` values imported from the legacy system sometimes contain more than one address or number. The send form uses the first valid email or 10-digit US phone in that field. Seven-digit local numbers cannot be sent until an area code is stored.
