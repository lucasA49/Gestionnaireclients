import { query } from '../config/db.js'

export const DashboardModel = {
  async stats() {
    const { rows } = await query(`
      SELECT
        (SELECT COUNT(*) FROM contacts WHERE kind = 'prospect' AND pipeline_stage <> 'perdu')            AS open_prospects,
        (SELECT COALESCE(SUM(estimated_value), 0) FROM contacts WHERE kind = 'prospect' AND pipeline_stage <> 'perdu') AS pipeline_value,
        (SELECT COUNT(*) FROM contacts WHERE kind = 'client' AND client_status = 'actif')               AS active_clients,
        (SELECT COALESCE(SUM(CASE billing_frequency
                  WHEN 'mensuel' THEN contract_amount
                  WHEN 'trimestriel' THEN contract_amount / 3
                  WHEN 'annuel' THEN contract_amount / 12
                  ELSE 0 END), 0)
           FROM contacts WHERE kind = 'client' AND client_status = 'actif')                              AS mrr,
        (SELECT COUNT(*) FROM contacts WHERE next_follow_up_at < CURRENT_DATE
            AND (kind = 'client' OR pipeline_stage <> 'perdu'))                                          AS overdue_follow_ups,
        (SELECT COUNT(*) FROM contacts WHERE next_follow_up_at::date = CURRENT_DATE
            AND (kind = 'client' OR pipeline_stage <> 'perdu'))                                          AS today_follow_ups,
        (SELECT COUNT(*) FROM quotes WHERE status = 'envoye')                                            AS pending_quotes,
        (SELECT COALESCE(SUM(total_ht), 0) FROM quotes WHERE status = 'envoye')                          AS pending_quotes_value,
        (SELECT COALESCE(SUM(total_ht), 0) FROM quotes WHERE status = 'accepte'
            AND date_trunc('year', issue_date) = date_trunc('year', CURRENT_DATE))                       AS accepted_quotes_year,
        (SELECT COUNT(*) FROM quotes WHERE status IN ('accepte','refuse'))                               AS decided_quotes,
        (SELECT COUNT(*) FROM quotes WHERE status = 'accepte')                                           AS accepted_quotes
    `)
    return rows[0]
  },

  async pipeline() {
    const { rows } = await query(`
      SELECT pipeline_stage AS stage, COUNT(*) AS count, COALESCE(SUM(estimated_value), 0) AS value
      FROM contacts WHERE kind = 'prospect' GROUP BY pipeline_stage
    `)
    return rows
  },

  async expiringContracts(days = 60) {
    const { rows } = await query(
      `SELECT id, first_name, last_name, company, contract_type, contract_end, contract_amount, billing_frequency, auto_renew
       FROM contacts
       WHERE kind = 'client' AND client_status <> 'resilie'
         AND contract_end IS NOT NULL AND contract_end <= CURRENT_DATE + $1::int
       ORDER BY contract_end ASC LIMIT 8`,
      [days],
    )
    return rows
  },

  async upcomingFollowUps(limit = 8) {
    const { rows } = await query(
      `SELECT id, kind, first_name, last_name, company, next_follow_up_at, next_follow_up_note, pipeline_stage, temperature
       FROM contacts
       WHERE next_follow_up_at IS NOT NULL AND (kind = 'client' OR pipeline_stage <> 'perdu')
       ORDER BY next_follow_up_at ASC LIMIT $1`,
      [limit],
    )
    return rows
  },
}
