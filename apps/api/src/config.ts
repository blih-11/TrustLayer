function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Check your .env file.`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  otpSecret: required('OTP_SECRET'),
  otpTtlMinutes: 10,
  otpResendSeconds: 60,
  otpMaxAttempts: 5,
};
