import type { SupabaseClient } from '@supabase/supabase-js';
import type { Change, Snapshot } from './sync';

/** Everything that talks to Supabase. The rules live in `supabase/migrations`, not here. */

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Without these settings the app runs as a demo with sample data on this device only. */
export const isShared = Boolean(URL && KEY);

/** The server understood the request and refused it, so trying again will not help. */
export class RejectedError extends Error {}

let client: Promise<SupabaseClient> | undefined;
const connect = () =>
  (client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(URL!, KEY!, { auth: { detectSessionInUrl: false } })));

interface Result {
  data: unknown;
  error: { message: string; code?: string } | null;
  status: number;
}

/** 401 can heal once the session refreshes, 408, 429 and 5xx once the server recovers. */
const check = ({ data, error, status }: Result) => {
  if (!error) return data;
  const refused = status >= 400 && status < 500 && ![401, 408, 429].includes(status);
  throw refused ? new RejectedError(error.message) : new Error(error.message);
};

export const remote = {
  async hasSession(): Promise<boolean> {
    const { data } = await (await connect()).auth.getSession();
    return Boolean(data.session);
  },

  /** False when the code is wrong. Throws when the server cannot be reached. */
  async signIn(code: string): Promise<boolean> {
    const db = await connect();
    if (!(await remote.hasSession())) {
      const { error } = await db.auth.signInAnonymously();
      if (error) throw new Error(error.message);
    }
    return check(await db.rpc('redeem_code', { input: code })) === true;
  },

  async signOut() {
    const db = await connect();
    await db.rpc('leave');
    await db.auth.signOut({ scope: 'local' });
  },

  /** Null when this device has no access, or no longer has it. */
  load: async () => check(await (await connect()).rpc('load_snapshot')) as Snapshot | null,
  revision: async () => check(await (await connect()).rpc('data_revision')) as number | null,

  async apply(changes: Change[]) {
    const db = await connect();
    for (const c of changes) {
      const table = db.from(c.table);
      check(
        c.kind === 'upsert'
          ? await table.upsert(c.rows, { onConflict: c.onConflict })
          : c.kind === 'update'
            ? await table.update(c.values).match(c.match)
            : await table.delete().match(c.match),
      );
    }
  },

  async resetCode(kind: 'staff' | 'parent', id: string) {
    check(await (await connect()).rpc('reset_code', { owner_kind: kind, owner_id: id }));
  },
  /** Tells the server this person is here. Teachers get back who was last here how many seconds ago. */
  heartbeat: async () => check(await (await connect()).rpc('heartbeat')) as { kind: 'staff' | 'parent'; id: string; seconds: number }[],
  async editMessage(id: string, text: string) {
    check(await (await connect()).rpc('edit_parent_message', { message_id: id, message: text }));
  },
  async deleteMessage(id: string) {
    check(await (await connect()).rpc('delete_parent_message', { message_id: id }));
  },
  async sendMessage(id: string, studentId: string, text: string, date: string) {
    check(await (await connect()).rpc('send_parent_message', { message_id: id, child_id: studentId, message: text, on_date: date }));
  },
};
