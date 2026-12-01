import { describe, it, expect } from 'vitest'
import { parseCsv, toCsv } from '../lib/csv.js'
import { guessMapping, buildRows, exportRows } from '../features/contacts/contactCsv.js'
import { fill, missingVariables } from '../features/templates/variables.js'

describe('CSV', () => {
  it('lit un export Excel français (BOM, « ; », guillemets, retours à la ligne)', () => {
    const { delimiter, rows } = parseCsv('﻿Prénom;Nom;Notes\r\nÉlodie;Martin;"Très ""chaude""\nà rappeler"\r\n\r\nPaul;Durand;\r\n')
    expect(delimiter).toBe(';')
    expect(rows).toEqual([['Prénom', 'Nom', 'Notes'], ['Élodie', 'Martin', 'Très "chaude"\nà rappeler'], ['Paul', 'Durand', '']])
  })

  it('détecte la virgule et la tabulation', () => {
    expect(parseCsv('a,b\n1,2').rows[1]).toEqual(['1', '2'])
    expect(parseCsv('a\tb\n1\t2').rows[1]).toEqual(['1', '2'])
  })

  it("neutralise les formules à l'export (injection CSV) sans abîmer les nombres", () => {
    const csv = toCsv([['=HYPERLINK("http://x")', '+33 6 12', '-12,5', '@cmd', 'a;b']])
    expect(csv).toBe('﻿"\'=HYPERLINK(""http://x"")";\'+33 6 12;-12,5;\'@cmd;"a;b"')
  })
})

describe('import de contacts', () => {
  it('reconnaît les colonnes courantes, sans accents ni casse', () => {
    expect(guessMapping(['PRENOM', 'Nom de famille', 'E-mail', 'Société', 'Inconnue', 'Fin du contrat'], 'client')).toEqual(['first_name', 'last_name', 'email', 'company', '', 'contract_end'])
    expect(guessMapping(['Fin du contrat'], 'prospect')).toEqual([''], 'champ client ignoré pour des prospects')
  })

  it('convertit dates, libellés, booléens et nom complet', () => {
    const [row] = buildRows(
      [['Élodie Martin Durand', 'PME (10 – 249)', 'linkedin', '31/12/2026', 'oui', 'Chaud']],
      ['full_name', 'company_type', 'source', 'contract_end', 'auto_renew', 'temperature'],
    )
    expect(row).toEqual({ first_name: 'Élodie', last_name: 'Martin Durand', company_type: 'pme', source: 'linkedin', contract_end: '2026-12-31', auto_renew: true, temperature: 'chaud' })
  })

  it("exporte des libellés lisibles, réimportables à l'identique", () => {
    const [header, line] = exportRows([{ first_name: 'A', last_name: 'B', source: 'site_web', estimated_value: 1500.5, pipeline_stage: 'qualifie', owner_name: 'Lucas', created_at: '2026-11-30T10:00:00.000Z' }], 'prospect')
    expect(line[header.indexOf('Source')]).toBe('Site web')
    expect(line[header.indexOf('Valeur estimée (€ HT)')]).toBe('1500,5')
    expect(line[header.indexOf('Étape')]).toBe('Qualifié')
    const mapping = guessMapping(header, 'prospect')
    const [back] = buildRows([line], mapping)
    expect(back).toMatchObject({ first_name: 'A', last_name: 'B', source: 'site_web', pipeline_stage: 'qualifie' })
  })
})

describe('étiquettes en CSV', () => {
  it('exportées séparées par des virgules, reconnues à l’import', () => {
    const [header, line] = exportRows([{ first_name: 'A', last_name: 'B', tags: [{ name: 'VIP' }, { name: 'Salon 2026' }] }], 'client')
    expect(line[header.indexOf('Étiquettes')]).toBe('VIP, Salon 2026')
    expect(guessMapping(['Tags'], 'client')).toEqual(['tags'])
    expect(buildRows([['VIP, Salon']], ['tags'])[0]).toEqual({ tags: 'VIP, Salon' })
  })
})

describe('modèles de messages', () => {
  it('remplace les variables et signale celles qui manquent', () => {
    const vars = { prenom: 'Élodie', entreprise: '', devis: 'DEV-1' }
    expect(fill('Bonjour {prenom}, devis {devis} {inconnue}', vars)).toBe('Bonjour Élodie, devis DEV-1 {inconnue}')
    expect(missingVariables('{prenom} {entreprise} {inconnue}', vars)).toEqual(['entreprise'])
  })
})
