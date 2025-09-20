import * as bcrypt from 'bcryptjs';

export function generateOtpCode() {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
}

export async function hashData(data: string) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(data, salt);
}

export async function compareHash(data: string, hash: string) {
  return bcrypt.compare(data, hash);
}
