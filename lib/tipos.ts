// Tipos de los JSON que genera scripts/generar_agregados.py.

export type DiaMaximo = {
  fecha: string; // 'AAAA-MM-DD'
  maximo: number; // °C, 1 decimal
  hora_maximo: string; // 'HH:MM', tal como viene en la fuente
};

export type DiaRanking = DiaMaximo & { puesto: number };

export type Estacion = {
  codigo_estacion: string;
  nombre_estacion: string;
  codigo_sensor: string;
  descripcion_sensor: string;
  unidad_medida: string;
  primer_dia: string | null;
  ultimo_dia: string | null;
  total_dias: number;
  ranking: DiaRanking[];
};

export type MaximoDiario = {
  generado_en: string;
  ultimo_dato: string | null;
  sensor_por_estacion: Record<string, string>;
  estaciones: Estacion[];
};

export type SerieAnual = {
  generado_en: string;
  ultimo_dato: string | null;
  sensor_por_estacion: Record<string, string>;
  estaciones: Record<string, DiaMaximo[]>;
};

export type Confiabilidad = {
  generado_en: string;
  ultimo_dato: string | null;
  filas_limpias: number;
  rechazados: {
    total: number;
    por_motivo: { motivo: string; filas: number }[];
  };
  maximo_sin_limpiar: number | null;
  maximo_limpio: number | null;
  unidad: string;
};

export type PatronMes = {
  mes: number;
  dias: number;
  promedio_maximo: number | null;
  maximo: number | null;
};

export type PatronHora = { hora: number; dias: number };

export type PatronMesHora = {
  generado_en: string;
  ultimo_dato: string | null;
  sensor_por_estacion: Record<string, string>;
  estaciones: Record<string, { por_mes: PatronMes[]; por_hora: PatronHora[] }>;
};

export type Lectura = { hora: string; valor: number };

export type DetalleDia = {
  fecha: string;
  sensor_por_estacion: Record<string, string>;
  generado_en: string;
  ultimo_dato: string | null;
  estaciones: Record<string, Lectura[]>;
};
