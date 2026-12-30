export const CATALUNYA_LOCATIONS: Record<string, Record<string, string[]>> = {
  Tarragona: {
    'Baix Camp': [
      'Reus',
      'Cambrils',
      'Mont-roig del Camp',
      'Riudoms',
      'La Selva del Camp',
      "Vandellòs i l'Hospitalet de l'Infant",
      'Almoster',
      'Botarell',
      'Castellvell del Camp',
      'Les Borges del Camp',
      'Montbrió del Camp',
      'Riudecanyes',
      'Vinyols i els Arcs',
    ],
    Tarragonès: ['Tarragona', 'Salou', 'Vila-seca', 'Torredembarra', 'Altafulla', 'Constantí'],
    'Alt Camp': ['Valls', 'Alcover', 'El Pla de Santa Maria', 'Vilallonga del Camp'],
    'Baix Penedès': ['El Vendrell', 'Calafell', 'Cunit', "L'Arboç"],
    Priorat: ['Falset', 'Cornudella de Montsant', 'Gratallops'],
    'Conca de Barberà': ['Montblanc', "L'Espluga de Francolí", 'Santa Coloma de Queralt'],
    "Ribera d'Ebre": ["Móra d'Ebre", 'Flix', 'Ascó'],
    'Baix Ebre': ['Tortosa', 'Roquetes', "L'Ametlla de Mar", 'Deltebre'],
    Montsià: ['Amposta', 'La Ràpita', 'Alcanar', 'Ulldecona'],
    'Terra Alta': ['Gandesa', 'Batea', 'Corbera d’Ebre'],
  },
  Barcelona: {
    Barcelonès: ['Barcelona', "L'Hospitalet de Llobregat", 'Badalona', 'Santa Coloma de Gramenet'],
    'Vallès Occidental': ['Sabadell', 'Terrassa', 'Sant Cugat del Vallès', 'Rubí'],
    'Baix Llobregat': ['Cornellà de Llobregat', 'Sant Boi de Llobregat', 'Gavà', 'Castelldefels'],
    Maresme: ['Mataró', 'Arenys de Mar', 'Calella'],
  },
  Girona: {
    Gironès: ['Girona', 'Salt', 'Banyoles'],
    'Alt Empordà': ['Figueres', 'Roses', "L'Escala"],
    Selva: ['Blanes', 'Lloret de Mar', 'Santa Coloma de Farners'],
  },
  Lleida: {
    Segrià: ['Lleida', 'Alcarràs', 'Balaguer'],
    Urgell: ['Tàrrega', 'Agramunt', 'Bellpuig'],
    'Alt Urgell': ['La Seu d’Urgell', 'Oliana'],
  },
};

export const SCHOOLS_SUGGESTIONS: string[] = [
  'Institut Salvador Vilaseca (Reus)',
  'Institut Baix Camp (Reus)',
  'Institut Gabriel Ferrater i Soler (Reus)',
  'Institut Josep Tapiró (Reus)',
  'Institut Gaudí (Reus)',
  'Institut Domènech i Montaner (Reus)',
  'Institut Roseta Mauri (Reus)',
  'Institut Ramon Berenguer IV (Cambrils)',
  'Institut Mar de la Frau (Cambrils)',
  'Institut Martí l’Humà (Montblanc)',
  'Institut Martí i Franquès (Tarragona)',
  'Institut Pons d’Icart (Tarragona)',
];

export const EDUCATION_STAGES: Array<{ stage: string; courses: string[] }> = [
  {
    stage: 'ESO',
    courses: ["1r d'ESO", "2n d'ESO", "3r d'ESO", "4t d'ESO"],
  },
  {
    stage: 'Batxillerat',
    courses: ['1r de Batxillerat', '2n de Batxillerat'],
  },
  {
    stage: 'Cicles Formatius',
    courses: ['CFGM 1r', 'CFGM 2n', 'CFGS 1r', 'CFGS 2n'],
  },
];
