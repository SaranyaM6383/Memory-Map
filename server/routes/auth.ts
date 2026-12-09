import { Router } from 'express';
import { z } from 'zod';
import { systemCapabilities } from '../config.js';
import { AuthenticatedRequest, requireAuth, signLocalToken } from '../middleware/auth.js';
import {
  deleteAllUserData,
  getOrCreateDemoUser,
  getSupabaseAdmin,
  getUserProfile,
  loginUserLocal,
  registerUserLocal,
  updateUserPreferences,
  upsertSupabaseProfile,
} from '../services/storeService.js';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().min(1).max(80).optional().default('Memory Explorer'),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

router.post('/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    }
    const { email, password, fullName } = parsed.data;

    const supabase = getSupabaseAdmin();
    if (systemCapabilities.supabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (error || !data.user) {
        return res.status(400).json({ error: error?.message || 'Registration failed.' });
      }
      const profile = await upsertSupabaseProfile({
        id: data.user.id,
        email: data.user.email || email,
        fullName,
      });
      // Sign in via anon client or issue local session bridge if needed
      const token = signLocalToken({ id: profile.id, email: profile.email, isDemo: false });
      return res.status(201).json({ token, user: profile, isDemoSession: false });
    }

    const user = await registerUserLocal(email, password, fullName);
    const token = signLocalToken({ id: user.id, email: user.email, isDemo: false });
    const { passwordHash: _, ...safeUser } = user;
    return res.status(201).json({ token, user: safeUser, isDemoSession: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to register account.';
    return res.status(400).json({ error: msg });
  }
});

router.post('/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide a valid email and password.' });
    }
    const { email, password } = parsed.data;

    const user = await loginUserLocal(email, password);
    const token = signLocalToken({ id: user.id, email: user.email, isDemo: false });
    const { passwordHash: _, ...safeUser } = user;
    return res.json({ token, user: safeUser, isDemoSession: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid credentials.';
    return res.status(401).json({ error: msg });
  }
});

router.post('/demo', async (_req, res) => {
  try {
    const demoUser = await getOrCreateDemoUser();
    const token = signLocalToken({ id: demoUser.id, email: demoUser.email, isDemo: true });
    const { passwordHash: _, ...safeUser } = demoUser;
    return res.json({ token, user: safeUser, isDemoSession: true });
  } catch {
    return res.status(500).json({ error: 'Failed to start interactive demo workspace.' });
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const profile = await getUserProfile(req.user!.id);
    if (!profile) {
      return res.status(404).json({ error: 'User profile not found.' });
    }
    const { passwordHash: _, ...safeUser } = profile;
    return res.json({ user: safeUser, isDemoSession: req.user!.isDemo });
  } catch {
    return res.status(500).json({ error: 'Failed to load user profile.' });
  }
});

router.patch('/preferences', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(1).max(80).optional(),
      preferredLanguage: z.enum(['en', 'ta', 'tanglish']).optional(),
      privacyAiAnalysis: z.boolean().optional(),
      privacyAutoConnect: z.boolean().optional(),
      privacyReminders: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid preferences update.' });
    }
    const updated = await updateUserPreferences(req.user!.id, parsed.data);
    const { passwordHash: _, ...safeUser } = updated;
    return res.json({ user: safeUser });
  } catch {
    return res.status(500).json({ error: 'Failed to update preferences.' });
  }
});

router.delete('/account', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    await deleteAllUserData(req.user!.id);
    return res.json({ success: true, message: 'All personal memory data has been permanently deleted.' });
  } catch {
    return res.status(500).json({ error: 'Failed to delete user data.' });
  }
});

export default router;
