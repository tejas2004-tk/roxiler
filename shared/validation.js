import { z } from 'zod';

export const roles = ['admin', 'user', 'owner'];
export const signupRoles = ['user', 'owner'];
export const roleLabels = { admin: 'Administrator', user: 'Normal user', owner: 'Store owner' };

const length = (value) => Array.from(value).length;

const name = z.string().trim()
  .refine((value) => length(value) >= 20, 'Use at least 20 characters.')
  .refine((value) => length(value) <= 60, 'Use at most 60 characters.');
const email = z.string().trim().toLowerCase().max(254, 'Use at most 254 characters.')
  .pipe(z.email({ error: 'Enter a valid email address.' }));
const address = z.string().trim().min(1, 'Enter an address.')
  .refine((value) => length(value) <= 400, 'Use at most 400 characters.');

export const password = z.string()
  .refine((value) => length(value) >= 8, 'Use at least 8 characters.')
  .refine((value) => length(value) <= 16, 'Use at most 16 characters.')
  .regex(/\p{Lu}/u, 'Include at least one uppercase letter.')
  .regex(/[\p{P}\p{S}]/u, 'Include at least one special character.');

export const signup = z.object({ name, email, address, password });
export const registration = signup.extend({ accountType: z.enum(signupRoles).default('user') });
export const login = z.object({
  email,
  password: z.string().min(1, 'Enter your password.')
    .refine((value) => length(value) <= 16, 'Use at most 16 characters.'),
});
export const changePassword = z.object({ currentPassword: login.shape.password, newPassword: password })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ['newPassword'],
    message: 'Choose a different password.',
  });

export const newUser = signup.extend({ role: z.enum(roles) });
export const newStore = z.object({
  name, email, address,
  ownerId: z.number().int().positive().max(2147483647).optional(),
});
export const rating = z.object({ score: z.number().int().min(1).max(5) });
