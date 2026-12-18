import crypto from 'crypto';
import QRCode from 'qrcode';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// Base32 encode
function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

// Base32 decode
function base32Decode(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/=+$/, '').replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const val = BASE32_ALPHABET.indexOf(clean[i]);
    if (val === -1) continue;

    value = (value << 5) | val;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

// Generate 6-digit TOTP code for a specific counter
function generateHOTP(secretBuffer: Buffer, counter: number): string {
  const counterBuffer = Buffer.alloc(8);
  let temp = counter;
  for (let i = 7; i >= 0; i--) {
    counterBuffer[i] = temp & 0xff;
    temp = temp >> 8;
  }

  const hmac = crypto.createHmac('sha1', secretBuffer);
  hmac.update(counterBuffer);
  const digest = hmac.digest();

  const offset = digest[digest.length - 1] & 0xf;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  const otp = binary % 1000000;
  return otp.toString().padStart(6, '0');
}

export interface MfaSetupData {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}

/**
 * Generate a new RFC 6238 TOTP secret and QR code for user setup
 */
export async function generateMfaSetup(userEmail: string, appName = 'Bachat'): Promise<MfaSetupData> {
  const randomBytes = crypto.randomBytes(20);
  const secret = base32Encode(randomBytes);
  const encodedEmail = encodeURIComponent(userEmail);
  const encodedIssuer = encodeURIComponent(appName);

  const otpauthUrl = `otpauth://totp/${encodedIssuer}:${encodedEmail}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;

  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl, {
    width: 240,
    margin: 2,
    color: {
      dark: '#09090b',
      light: '#ffffff'
    }
  });

  return {
    secret,
    otpauthUrl,
    qrCodeDataUrl
  };
}

/**
 * Verify a 6-digit TOTP token against the user's secret (RFC 6238 standard with ±1 step window)
 */
export function verifyMfaToken(token: string, secret: string): boolean {
  if (!token || !secret) return false;
  try {
    const cleanToken = token.replace(/\s+/g, '').trim();
    if (cleanToken.length !== 6 || !/^\d{6}$/.test(cleanToken)) return false;

    const secretBuffer = base32Decode(secret);
    const currentCounter = Math.floor(Date.now() / 1000 / 30);

    // Check window: previous step (-30s), current step (0s), next step (+30s)
    for (let offset = -1; offset <= 1; offset++) {
      const generated = generateHOTP(secretBuffer, currentCounter + offset);
      if (generated === cleanToken) {
        return true;
      }
    }

    return false;
  } catch (err) {
    console.error('MFA token verification error:', err);
    return false;
  }
}
