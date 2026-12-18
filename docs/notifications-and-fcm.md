# Bachat Notification System & Firebase Cloud Messaging (FCM) Setup

Bachat features a modular, privacy-first notification architecture designed for self-hosters. The notification system operates entirely in-app by default, requiring **no third-party cloud services or accounts**.

Optional **Firebase Cloud Messaging (FCM)** can be enabled if you wish to deliver direct push notifications to registered Flutter (Android & iOS) mobile builds.

---

## Architecture Overview

```
                      ┌──────────────────────────────────────────────┐
                      │              Notification Hub                │
                      │  (Deduplication, Preferences, Idempotency)   │
                      └──────────────────────┬───────────────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
            ┌──────────────────────┐                   ┌──────────────────────┐
            │   Database Record    │                   │   Async Background   │
            │  (In-App Ledger/UI)  │                   │       Delivery       │
            └──────────────────────┘                   └───────────┬──────────┘
                                                                   │
                                                ┌──────────────────┴──────────────────┐
                                                ▼                                     ▼
                                     ┌──────────────────────┐              ┌──────────────────────┐
                                     │    NoneProvider      │              │     FCMProvider      │
                                     │   (In-App Only)      │              │   (firebase-admin)   │
                                     └──────────────────────┘              └──────────┬───────────┘
                                                                                      ▼
                                                                           ┌──────────────────────┐
                                                                           │  Registered Devices  │
                                                                           │  (Flutter Mobile)    │
                                                                           └──────────────────────┘
```

### Key Principles
1. **Zero External Dependency by Default**: Bachat functions completely without Firebase. If FCM is disabled or unconfigured, all alerts (bills, recurring rollovers, budget alerts) are persisted and displayed inside the application UI.
2. **Provider Pluggability**: The provider interface (`NotificationProvider`) supports `none` and `fcm`. Additional providers (e.g. NTFY, Gotify, WebPush, APNS) can be implemented without touching business logic.
3. **Encrypted Credentials at Rest**: Firebase service account private keys are encrypted using AES-256-GCM before being stored in the database. Credentials are never sent in API responses or logs.
4. **Idempotency & Deduplication**: All recurring and bill alerts use stable 24-hour idempotency keys to prevent duplicate notifications during sync loops or retries.
5. **Token Rotation & Pruning**: Device tokens are validated and automatically cleaned up if Firebase returns registration expiration codes (`messaging/registration-token-not-registered`).

---

## Self-Hosted Firebase Setup Guide

Follow these steps if you are running a self-hosted Bachat instance and want native mobile push notifications.

> [!IMPORTANT]
> **Mobile Client Compatibility Requirement**
> Server-side Firebase credentials alone cannot deliver push notifications to a generic mobile build. The Android/iOS application build must bundle the `google-services.json` from the **exact same Firebase project** configured on your Bachat server. Users cannot switch Firebase projects solely by updating server credentials.

### Step 1: Create a Firebase Project
1. Go to the [Firebase Console](https://console.firebase.google.com/).
2. Click **Add Project** and give it a name (e.g. `my-bachat-app`).
3. Note your **Project ID** (e.g. `my-bachat-app-12345`).

### Step 2: Register the Mobile App in Firebase
1. In your Firebase project dashboard, click the **Android** icon to add an Android app.
2. Enter your Android package name (e.g. `np.bachat.app`).
3. Download the generated `google-services.json` file.
4. Place `google-services.json` inside your Flutter project at `android/app/google-services.json`.

### Step 3: Generate Service Account Credentials
1. In Firebase Console, go to **Project Settings** (gear icon) → **Service accounts**.
2. Under Firebase Admin SDK, select **Node.js**.
3. Click **Generate new private key** and download the `.json` file.

### Step 4: Configure the Bachat Server
You have two options to configure FCM:

#### Option A: Web Admin Interface (Recommended)
1. Log into your Bachat web instance as an administrator.
2. Navigate to **Settings** → **Firebase & Push**.
3. Check **Enable Firebase Cloud Messaging**.
4. Enter your **Firebase Project ID**.
5. Paste the contents of your downloaded service account JSON file into the textarea.
6. Click **Save Configuration**. (Credentials are encrypted with AES-256-GCM before saving).
7. Click **Validate Connection** to verify that Firebase Admin successfully connects.

#### Option B: Environment Variables
Alternatively, you can provide configuration via `.env.local` or Docker environment variables:
```bash
FCM_ENABLED=true
FIREBASE_PROJECT_ID=my-bachat-app-12345
FIREBASE_SERVICE_ACCOUNT='{"type":"service_account","project_id":"my-bachat-app-12345",...}'
```

### Step 5: Test and Verify
1. In **Settings** → **Firebase & Push**, click **Validate Connection**.
2. Click **Send Test Push** to dispatch a test notification.
3. Open the notification bell in the web app to verify in-app delivery.

---

## Notification API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/v1/notifications` | `GET` | List notifications with pagination (`page`, `limit`, `status`, `category`) |
| `/api/v1/notifications` | `POST` | Execute bulk actions (`markRead`, `markAllRead`, `clearAll`, `check`) |
| `/api/v1/notifications` | `DELETE` | Dismiss a specific notification (`?id=...`) or clear all |
| `/api/v1/notifications/unread-count` | `GET` | Get total unread notifications count |
| `/api/v1/notifications/:id/read` | `PATCH` | Mark a specific notification as read |
| `/api/v1/notifications/:id` | `GET` | Retrieve single notification details |
| `/api/v1/notifications/:id` | `DELETE` | Dismiss single notification |
| `/api/v1/notifications/read-all` | `PATCH` | Mark all notifications as read |
| `/api/v1/notifications/preferences` | `GET` | Retrieve per-user category and channel preferences |
| `/api/v1/notifications/preferences` | `PUT` | Update per-user notification preferences |
| `/api/v1/push/devices` | `GET` | List user's registered mobile push devices |
| `/api/v1/push/devices` | `POST` | Register or rotate mobile device token (`deviceId`, `platform`, `fcmToken`) |
| `/api/v1/push/devices/:id` | `DELETE` | Unregister a mobile device |
| `/api/v1/push/test` | `POST` | Dispatch a test notification |

---

## Security & Privacy Considerations

- **Payload Minimization**: Push notification data payloads omit sensitive financial details (such as account numbers or passwords). Payloads contain generic summaries like *"New transaction detected"* with deep-link IDs.
- **Resource Ownership**: Device tokens and notifications are strictly scoped to the authenticated session's user ID.
- **Token Rotation**: When a device token is re-registered under a different user (e.g. account switch on a shared device), it is revoked from the former account.
