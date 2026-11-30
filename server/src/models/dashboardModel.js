import { query, queryOne } from '../config/db.js'
import { today, addDays, startOfDay, currentYear } from '../utils/dates.js'

const OPEN = "(kind = 'client' OR pipeline_stage <> 'perdu')"

export const DashboardModel = {
  async stats() {
    // « Aujourd'hui » s'entend dans le fuseau de l'entreprise (voir utils/dates.js)
    const day = today()
    const startToday = startOfDay(day)
    const startTomorrow = startOfDay(addDays(day, 1))
    const year = currentYear()

    return queryOne(
      `SELECT
        (SELECT COUNT(*) FROM contacts WHERE kind = 'prospect' AND pipeline_stage <> 'perdu')            AS open_prospects,
        (SELECT COALESCE(SUM(estimated_value), 0) FROM contacts WHERE kind = 'prospect' AND pipeline_stage <> 'perdu') AS pipeline_value,
        (SELECT COUNT(*) FROM contacts WHERE kind = 'client' AND client_status = 'actif')               AS active_clients,
        (SELECT COALESCE(SUM(CASE billing_frequency
                  WHEN 'mensuel' THEN contract_amount
                  WHEN 'trimestriel' THEN contract_amount / 3
                  WHEN 'annuel' THEN contract_amount / 12
                  ELSE 0 END), 0)
           FROM contacts WHERE kind = 'client' AND client_status = 'actif')                              AS mrr,
        (SELECT COUNT(*) FROM contacts WHERE next_follow_up_at < ? AND ${OPEN})                          AS overdue_follow_ups,
        (SELECT COUNT(*) FROM contacts WHERE next_follow_up_at >= ? AND next_follow_up_at < ? AND ${OPEN}) AS today_follow_ups,
        (SELECT COUNT(*) FROM quotes WHERE status = 'envoye')                                            AS pending_quotes,
        (SELECT COALESCE(SUM(total_ht), 0) FROM quotes WHERE status = 'envoye')                          AS pending_quotes_value,
        (SELECT COALESCE(SUM(total_ht), 0) FROM quotes WHERE status = 'accepte'
            AND issue_date BETWEEN ? AND ?)                                                              AS accepted_quotes_year,
        (SELECT COUNT(*) FROM quotes WHERE status IN ('accepte', 'refuse'))                              AS decided_quotes,
        (SELECT COUNT(*) FROM quotes WHERE status = 'accepte')                                           AS accepted_quotes`,
      [startToday, startToday, startTomorrow, `${year}-01-01`, `${year}-12-31`],
    )
  },

  async pipeline() {
    return query(`
      SELECT pipeline_stage AS stage, COUNT(*) AS count, COALESCE(SUM(estimated_value), 0) AS value
      FROM contacts WHERE kind = 'prospect' GROUP BY pipeline_stage
    `)
  },

  async expiringContracts(days = 60) {
    return query(
      `SELECT id, first_name, last_name, company, contract_type, contract_end, contract_amount, billing_frequency, auto_renew
       FROM contacts
       WHERE kind = 'client' AND client_status <> 'resilie'
         AND contract_end IS NOT NULL AND contract_end <= ?
       ORDER BY contract_end ASC, id LIMIT 8`,
      [addDays(today(), days)],
    )
  },

  async upcomingFollowUps(limit = 8) {
    return query(
      `SELECT id, kind, first_name, last_name, company, next_follow_up_at, next_follow_up_note, pipeline_stage, temperature
       FROM contacts
       WHERE next_follow_up_at IS NOT NULL AND ${OPEN}
       ORDER BY next_follow_up_at ASC, id LIMIT ?`,
      [Number(limit)],
    )
  },
}
