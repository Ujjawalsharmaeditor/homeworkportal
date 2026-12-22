const SUPABASE_URL = 'https://tsjmltmrzshglvoxkzrz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_wsn9ULfj5ArHPZl0G7T9uw_vnMj9dNC';

// Shared Supabase client used across all pages
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const auth = {
    async login(email, password, remember) {
        const { data, error } = await sb.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            return { ok: false, message: error.message };
        }

        if (remember) {
            localStorage.setItem('teacherEmail', email);
        } else {
            localStorage.removeItem('teacherEmail');
        }

        return { ok: true, user: data.user };
    },

    async logout() {
        await sb.auth.signOut();
    },

    async getSession() {
        const { data: { session } } = await sb.auth.getSession();
        return session;
    }
};