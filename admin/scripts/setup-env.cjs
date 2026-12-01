const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const target = path.join(__dirname, '..', '.env');
const secret = () => crypto.randomBytes(32).toString('hex');
if (!fs.existsSync(target)) {
  fs.writeFileSync(target, `APP_KEYS=${secret()},${secret()}\nADMIN_JWT_SECRET=${secret()}\nAPI_TOKEN_SALT=${secret()}\nTRANSFER_TOKEN_SALT=${secret()}\nENCRYPTION_KEY=${secret()}\nJWT_SECRET=${secret()}\n`, { mode: 0o600, flag: 'wx' });
  console.log('Created local secrets in admin/.env');
} else console.log('Existing admin/.env preserved');
