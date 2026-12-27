const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * A password for a newly seeded account. It is random, so nobody can learn it from the
 * repository; the seed script prints it once to be handed over.
 */
async function newAccountPassword() {
  const password = crypto.randomBytes(12).toString('base64url');
  return { password, hash: await bcrypt.hash(password, 10) };
}

module.exports = { newAccountPassword };
