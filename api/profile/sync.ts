// api/profile/sync.ts
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { authenticateRequest } from '../_lib/session.js';
import { getDb, ensureSchema } from '../_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthenticated' });
  }

  const sql = getDb();
  await ensureSchema(sql);

  if (req.method === 'GET') {
    try {
      const stateRows = await sql`
        SELECT progress_json, stats_json, rig_json, skill_tree_json, campaign_json, it_admin_json, dojo_json, notes_text, ui_layout_json, updated_at
        FROM operator_state
        WHERE profile_id = ${user.profileId}
        LIMIT 1
      `;

      const reports = await sql`
        SELECT id, operation_id, payload_json, resilience_json, created_at
        FROM reports
        WHERE profile_id = ${user.profileId}
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const defenseLogs = await sql`
        SELECT id, scenario_id, payload_json, resilience_json, created_at
        FROM defense_logs
        WHERE profile_id = ${user.profileId}
        ORDER BY created_at DESC
        LIMIT 100
      `;

      const runState = await sql`
        SELECT operation_id, seed, state_json, updated_at
        FROM active_run_state
        WHERE profile_id = ${user.profileId}
        LIMIT 1
      `;

      const achievements = await sql`
        SELECT achievement_key, unlocked_at
        FROM achievements
        WHERE profile_id = ${user.profileId}
      `;

      const state = stateRows[0] || {};

      return res.status(200).json({
        profile: user,
        state: {
          progress: state.progress_json || {},
          stats: state.stats_json || {},
          rig: state.rig_json || {},
          skillTree: state.skill_tree_json || {},
          campaign: state.campaign_json || {},
          itAdmin: state.it_admin_json || {},
          dojo: state.dojo_json || {},
          notes: state.notes_text || '',
          uiLayout: state.ui_layout_json || {},
          updatedAt: state.updated_at,
        },
        activeRunState: runState[0] ? {
          operationId: runState[0].operation_id,
          seed: runState[0].seed,
          state: runState[0].state_json,
          updatedAt: runState[0].updated_at,
        } : null,
        reports: reports.map(r => ({ ...r.payload_json, id: r.id, operationId: r.operation_id, resilience: r.resilience_json, createdAt: r.created_at })),
        defenseLogs: defenseLogs.map(d => ({ ...d.payload_json, id: d.id, scenarioId: d.scenario_id, resilience: d.resilience_json, createdAt: d.created_at })),
        achievements: achievements.map(a => a.achievement_key),
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Sync fetch failed' });
    }
  }

  if (req.method === 'POST') {
    try {
      const { state, activeRunState, reports, defenseLogs, achievements } = req.body || {};

      if (state) {
        await sql`
          INSERT INTO operator_state (
            profile_id, progress_json, stats_json, rig_json, skill_tree_json, campaign_json, it_admin_json, dojo_json, notes_text, ui_layout_json, updated_at
          ) VALUES (
            ${user.profileId},
            ${JSON.stringify(state.progress || {})},
            ${JSON.stringify(state.stats || {})},
            ${JSON.stringify(state.rig || {})},
            ${JSON.stringify(state.skillTree || {})},
            ${JSON.stringify(state.campaign || {})},
            ${JSON.stringify(state.itAdmin || {})},
            ${JSON.stringify(state.dojo || {})},
            ${state.notes || ''},
            ${JSON.stringify(state.uiLayout || {})},
            NOW()
          )
          ON CONFLICT (profile_id) DO UPDATE SET
            progress_json = COALESCE(${JSON.stringify(state.progress || {})}, operator_state.progress_json),
            stats_json = COALESCE(${JSON.stringify(state.stats || {})}, operator_state.stats_json),
            rig_json = COALESCE(${JSON.stringify(state.rig || {})}, operator_state.rig_json),
            skill_tree_json = COALESCE(${JSON.stringify(state.skillTree || {})}, operator_state.skill_tree_json),
            campaign_json = COALESCE(${JSON.stringify(state.campaign || {})}, operator_state.campaign_json),
            it_admin_json = COALESCE(${JSON.stringify(state.itAdmin || {})}, operator_state.it_admin_json),
            dojo_json = COALESCE(${JSON.stringify(state.dojo || {})}, operator_state.dojo_json),
            notes_text = COALESCE(${state.notes ?? null}, operator_state.notes_text),
            ui_layout_json = COALESCE(${JSON.stringify(state.uiLayout || {})}, operator_state.ui_layout_json),
            updated_at = NOW();
        `;
      }

      if (activeRunState !== undefined) {
        if (activeRunState === null) {
          await sql`DELETE FROM active_run_state WHERE profile_id = ${user.profileId}`;
        } else {
          await sql`
            INSERT INTO active_run_state (profile_id, operation_id, seed, state_json, updated_at)
            VALUES (${user.profileId}, ${activeRunState.operationId}, ${activeRunState.seed || ''}, ${JSON.stringify(activeRunState.state || {})}, NOW())
            ON CONFLICT (profile_id) DO UPDATE SET
              operation_id = ${activeRunState.operationId},
              seed = ${activeRunState.seed || ''},
              state_json = ${JSON.stringify(activeRunState.state || {})},
              updated_at = NOW();
          `;
        }
      }

      return res.status(200).json({ success: true, timestamp: new Date().toISOString() });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Sync update failed' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
