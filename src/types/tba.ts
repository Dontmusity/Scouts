export interface TbaTeam {
  team_number: number
  nickname: string
  key: string
}

export interface TbaRanking {
  rank: number
  team_key: string
  /** TBA anida el récord aquí; puede venir null si el evento aún no juega. */
  record: { wins: number; losses: number; ties: number } | null
  sort_orders?: number[] | null
}

export interface TbaAlliance {
  name: string
  picks: string[]
}

export interface EventTeam {
  teamNumber: number
  name: string
}

export interface EventRanking {
  rank: number
  teamNumber: number
  wins: number
  losses: number
  ties: number
  /** Ranking score (TBA sort_orders[0] / FTCScout rp); null si no viene. */
  rp: number | null
}

/** Un solo valor primitivo del desglose oficial — ver GameField.breakdownKey. */
export type BreakdownValue = number | boolean | string
export type AllianceBreakdown = Record<string, BreakdownValue>

/** Partido oficial del cronograma del evento — usado para autocompletar aliados y puntaje. */
export interface EventMatch {
  matchNumber: number
  red: number[]
  blue: number[]
  /** null hasta que el partido se jugó/publicó el resultado. */
  redScore: number | null
  blueScore: number | null
  /** Desglose de puntaje por categoría (auto/teleop/penalizaciones…); null si no está disponible. */
  redBreakdown: AllianceBreakdown | null
  blueBreakdown: AllianceBreakdown | null
  /**
   * Horario del partido (epoch ms). Opcionales porque los datos guardados antes
   * de agregar el horario no los traen. null = la fuente no lo publica.
   */
  scheduledTime?: number | null
  /** Hora estimada con el retraso real del evento (TBA predicted_time). */
  predictedTime?: number | null
  /** Hora en que de verdad empezó el partido. */
  actualTime?: number | null
}
